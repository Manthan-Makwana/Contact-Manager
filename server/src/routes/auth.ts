import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router, type Response } from 'express';
import {
  clearAuthCookie,
  requireAuth,
  setAuthCookie,
  signAuthToken,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimit.js';
import { Contact } from '../models/Contact.js';
import { ContactActivity } from '../models/ContactActivity.js';
import { ContactGroup } from '../models/ContactGroup.js';
import { Reminder } from '../models/Reminder.js';
import { User, type UserDocument } from '../models/User.js';
import { removeContactAvatarFile } from '../utils/trashCleanup.js';
import {
  changePasswordSchema,
  deleteAccountSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updatePreferencesSchema,
  updateProfileSchema,
} from '../validation/authSchema.js';

const router = Router();

function serializeUser(user: UserDocument) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl || '',
    preferences: user.preferences,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function zodFieldErrors(issues: Array<{ path: (string | number)[]; message: string }>) {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? 'form');
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

router.post('/register', authRateLimiter, async (req, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: 'Please review the highlighted fields.',
      errors: zodFieldErrors(parsed.error.issues),
    });
    return;
  }

  try {
    const normalizedEmail = parsed.data.email.toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail }).lean();
    if (existing) {
      res.status(409).json({
        message: 'An account with this email already exists.',
        errors: { email: 'An account with this email already exists.' },
      });
      return;
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const user = await User.create({
      name: parsed.data.name,
      email: normalizedEmail,
      passwordHash,
    });

    const token = signAuthToken(String(user._id));
    setAuthCookie(res, token);

    res.status(201).json({ user: serializeUser(user) });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ message: 'Unable to create account.' });
  }
});

router.post('/login', authRateLimiter, async (req, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: 'Enter your email and password.',
      errors: zodFieldErrors(parsed.error.issues),
    });
    return;
  }

  try {
    const user = await User.findOne({
      email: parsed.data.email.toLowerCase(),
    }).select('+passwordHash');

    if (!user) {
      res.status(401).json({ message: 'Invalid email or password.' });
      return;
    }

    const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ message: 'Invalid email or password.' });
      return;
    }

    const token = signAuthToken(String(user._id));
    setAuthCookie(res, token);

    res.json({ user: serializeUser(user) });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Unable to sign in.' });
  }
});

router.post('/logout', (_req, res: Response) => {
  clearAuthCookie(res);
  res.json({ message: 'Signed out.' });
});

router.post('/forgot-password', authRateLimiter, async (req, res: Response) => {
  const parsed = forgotPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: 'Enter a valid email address.',
      errors: zodFieldErrors(parsed.error.issues),
    });
    return;
  }

  try {
    const user = await User.findOne({
      email: parsed.data.email.toLowerCase(),
    });

    let devResetToken: string | undefined;
    if (user) {
      const rawToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = crypto
        .createHash('sha256')
        .update(rawToken)
        .digest('hex');

      user.resetPasswordTokenHash = tokenHash;
      user.resetPasswordExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await user.save();

      if (process.env.NODE_ENV !== 'production') {
        devResetToken = rawToken;
      }
    }

    res.json({
      message:
        'If an account exists for that email, a password reset link has been generated.',
      ...(devResetToken ? { resetToken: devResetToken } : {}),
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ message: 'Unable to process password reset request.' });
  }
});

router.post('/reset-password', authRateLimiter, async (req, res: Response) => {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: 'Please provide a valid reset token and password.',
      errors: zodFieldErrors(parsed.error.issues),
    });
    return;
  }

  try {
    const tokenHash = crypto
      .createHash('sha256')
      .update(parsed.data.token)
      .digest('hex');

    const user = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: new Date() },
    }).select('+resetPasswordTokenHash +resetPasswordExpiresAt');

    if (!user) {
      res.status(400).json({
        message: 'Reset token is invalid or has expired.',
      });
      return;
    }

    user.passwordHash = await bcrypt.hash(parsed.data.password, 10);
    user.resetPasswordTokenHash = null;
    user.resetPasswordExpiresAt = null;
    await user.save();

    const authToken = signAuthToken(String(user._id));
    setAuthCookie(res, authToken);

    res.json({
      message: 'Password updated successfully.',
      user: serializeUser(user),
    });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ message: 'Unable to reset password.' });
  }
});

router.get('/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  res.json({ user: serializeUser(req.user!) });
});

router.patch(
  '/profile',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        message: 'Please review the highlighted fields.',
        errors: zodFieldErrors(parsed.error.issues),
      });
      return;
    }

    try {
      const normalizedEmail = parsed.data.email.toLowerCase();
      const duplicate = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: req.user!._id },
      }).lean();

      if (duplicate) {
        res.status(409).json({
          message: 'Another account already uses this email address.',
          errors: { email: 'Email address is already in use.' },
        });
        return;
      }

      req.user!.name = parsed.data.name;
      req.user!.email = normalizedEmail;
      await req.user!.save();

      res.json({ user: serializeUser(req.user!) });
    } catch (err) {
      console.error('Profile update error:', err);
      res.status(500).json({ message: 'Failed to update profile.' });
    }
  }
);

router.patch(
  '/password',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        message: 'Please review the password fields.',
        errors: zodFieldErrors(parsed.error.issues),
      });
      return;
    }

    try {
      const userWithHash = await User.findById(req.user!._id).select(
        '+passwordHash'
      );
      if (!userWithHash) {
        res.status(404).json({ message: 'Account not found.' });
        return;
      }

      const matches = await bcrypt.compare(
        parsed.data.currentPassword,
        userWithHash.passwordHash
      );
      if (!matches) {
        res.status(400).json({
          message: 'Current password is incorrect.',
          errors: { currentPassword: 'Current password is incorrect.' },
        });
        return;
      }

      userWithHash.passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
      await userWithHash.save();

      res.json({ message: 'Password updated successfully.' });
    } catch (err) {
      console.error('Password change error:', err);
      res.status(500).json({ message: 'Failed to update password.' });
    }
  }
);

router.patch(
  '/preferences',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const parsed = updatePreferencesSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        message: 'Invalid workspace preferences.',
        errors: zodFieldErrors(parsed.error.issues),
      });
      return;
    }

    try {
      const user = req.user!;
      const currentPrefs = user.preferences ?? {};
      const nextPrefs = {
        ...currentPrefs,
        ...parsed.data,
        notifications: {
          ...currentPrefs.notifications,
          ...(parsed.data.notifications ?? {}),
        },
        savedFilters: {
          ...currentPrefs.savedFilters,
          ...(parsed.data.savedFilters ?? {}),
        },
      };

      user.set('preferences', nextPrefs);
      await user.save();

      res.json({ user: serializeUser(user) });
    } catch (err) {
      console.error('Preferences update error:', err);
      res.status(500).json({ message: 'Failed to save preferences.' });
    }
  }
);

router.delete(
  '/account',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const parsed = deleteAccountSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        message: 'Enter your password to confirm account deletion.',
      });
      return;
    }

    try {
      const user = await User.findById(req.user!._id).select('+passwordHash');
      if (!user) {
        res.status(404).json({ message: 'Account not found.' });
        return;
      }

      const matches = await bcrypt.compare(
        parsed.data.password,
        user.passwordHash
      );
      if (!matches) {
        res.status(401).json({ message: 'Password is incorrect.' });
        return;
      }

      const ownerId = user._id;
      const contacts = await Contact.find({ ownerId })
        .select('avatarUrl')
        .lean();

      await Promise.all([
        Contact.deleteMany({ ownerId }),
        ContactGroup.deleteMany({ ownerId }),
        Reminder.deleteMany({ ownerId }),
        ContactActivity.deleteMany({ ownerId }),
        ...contacts.map((c) => removeContactAvatarFile(c.avatarUrl)),
        User.deleteOne({ _id: ownerId }),
      ]);

      clearAuthCookie(res);
      res.json({ message: 'Account and all associated data permanently deleted.' });
    } catch (err) {
      console.error('Account deletion error:', err);
      res.status(500).json({ message: 'Failed to delete account.' });
    }
  }
);

export default router;
