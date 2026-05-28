import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import prisma from '../../config/prisma.js';
import { generateAccessToken, generateRefreshToken } from '../../utils/generateToken.js';
import { sendEmail } from '../../utils/sendEmail.js';
import { ApiError } from '../../utils/ApiError.js';

export const registerUser = async ({ username, email, fullName, password }) => {
  // 1. Check for existing user using Prisma ORM
  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [
        { email },
        { username }
      ]
    }
  });

  if (existingUser) {
    throw new ApiError(409, 'Email or username already taken');
  }

  // 2. Hash password and generate verify token
  const passwordHash = await bcrypt.hash(password, 12);
  const verifyToken  = crypto.randomBytes(32).toString('hex');
  const hashedVerifyToken = crypto.createHash('sha256').update(verifyToken).digest('hex');

  // 3. Create user using Prisma (this ensures all schema defaults like UUIDs and timestamps are respected)
  const user = await prisma.user.create({
    data: {
      username,
      email,
      passwordHash,
      fullName,
      verifyToken: hashedVerifyToken
    },
    select: {
      id: true,
      username: true,
      email: true,
      fullName: true,
      isVerified: true,
      avatarUrl: true
    }
  });

  // 4. Send verification email (non-blocking)
  const verifyUrl = `${process.env.CLIENT_URL}/verify-email/${verifyToken}`;
  if (process.env.NODE_ENV === 'development') {
    console.log(`\n=== DEV DEBUG: Verify Email URL for ${email} ===`);
    console.log(verifyUrl);
    console.log(`================================================\n`);
  }

  sendEmail({
    to: email, 
    subject: 'Verify your Nexus account',
    html: `
      <div style="font-family: sans-serif; max-w-md: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #333;">Welcome to Nexus!</h2>
        <p style="color: #555; line-height: 1.5;">Thank you for signing up. Please verify your email address to get full access to your account.</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${verifyUrl}" style="background-color: #3b82f6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Verify Email</a>
        </div>
        <p style="color: #999; font-size: 12px; margin-top: 20px;">If you didn't create an account, you can safely ignore this email.</p>
      </div>
    `,
  })
    .then(info => console.log(`[auth.service] Verification email successfully dispatched to ${email}`))
    .catch(err => console.error(`[auth.service] Failed to send verification email to ${email}:`, err));

  // 5. Generate and return tokens
  return { 
    user, 
    accessToken: generateAccessToken(user.id), 
    refreshToken: generateRefreshToken(user.id) 
  };
};

export const loginUser = async ({ email, password }) => {
  // 1. Find user by email
  const user = await prisma.user.findUnique({
    where: { email }
  });

  // 2. Check if user exists and has a password (OAuth users might not have a password)
  if (!user || !user.passwordHash) {
    throw new ApiError(401, 'Invalid credentials');
  }

  // 3. Verify password
  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid credentials');
  }

  // 4. Update last seen timestamp
  await prisma.user.update({
    where: { id: user.id },
    data: { lastSeen: new Date() }
  });

  // 5. Strip sensitive data before returning
  const safeUser = {
    id: user.id,
    username: user.username,
    email: user.email,
    fullName: user.fullName,
    isVerified: user.isVerified,
    avatarUrl: user.avatarUrl
  };

  return { 
    user: safeUser, 
    accessToken: generateAccessToken(user.id), 
    refreshToken: generateRefreshToken(user.id) 
  };
};

export const refreshAccessToken = async (token) => {
  if (!token) throw new ApiError(401, 'Refresh token missing');
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    if (decoded.type !== 'refresh') throw new ApiError(401, 'Invalid token type');
    
    // Check if user still exists
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true }
    });

    if (!user) throw new ApiError(401, 'User not found');
    
    return { 
      accessToken: generateAccessToken(user.id), 
      refreshToken: generateRefreshToken(user.id) 
    };
  } catch (error) {
    // jwt.verify throws if token is expired or invalid
    throw new ApiError(401, 'Invalid or expired refresh token');
  }
};

export const forgotPassword = async (email) => {
  console.log('FORGOT PASSWORD FLOW STARTED');
  
  const user = await prisma.user.findUnique({ 
    where: { email },
    select: { id: true, fullName: true, email: true }
  });
  
  if (!user) {
    console.log('USER NOT FOUND:', email, '- exiting silently to prevent enumeration');
    return; // Fail silently for security
  }
  
  console.log('USER FOUND:', user.email);
  
  const token   = crypto.randomBytes(32).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
  const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
  
  await prisma.user.update({
    where: { email },
    data: { resetToken: hashedToken, resetExpires: expires }
  });

  const resetUrl = `${process.env.CLIENT_URL}/reset-password/${token}`;
  
  console.log('RESET TOKEN:', token);
  console.log('RESET URL:', resetUrl);

  try {
    console.log('SENDING EMAIL...');
    const info = await sendEmail({
      to: email, 
      subject: 'Reset your Nexus password',
      html: `
        <div style="font-family: sans-serif; max-w-md: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
          <h2 style="color: #333;">Password Reset Request</h2>
          <p style="color: #555; line-height: 1.5;">We received a request to reset your password for your Nexus account. This link will expire in 1 hour.</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${resetUrl}" style="background-color: #3b82f6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Reset Password</a>
          </div>
          <p style="color: #999; font-size: 12px; margin-top: 20px;">If you didn't request a password reset, you can safely ignore this email.</p>
        </div>
      `,
    });
    console.log('EMAIL SENT SUCCESSFULLY');
    console.log('Transporter response:', info?.response);
  } catch (err) {
    console.error('FORGOT PASSWORD ERROR:', err);
    console.log(`\n=== DEV FALLBACK: MANUAL TESTING ===`);
    console.log(`Because email delivery failed, you can manually use this URL to reset the password:`);
    console.log(`${resetUrl}`);
    console.log(`====================================\n`);
    
    // We intentionally do NOT throw here so the frontend still shows success,
    // avoiding leaking the fact that the email delivery failed for an existing account.
  }
};

export const resetPassword = async (token, newPassword) => {
  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
  const user = await prisma.user.findFirst({
    where: {
      resetToken: hashedToken,
      resetExpires: { gt: new Date() }
    },
    select: { id: true }
  });

  if (!user) throw new ApiError(400, 'Invalid or expired reset token');
  
  const passwordHash = await bcrypt.hash(newPassword, 12);
  
  await prisma.user.update({
    where: { id: user.id },
    data: { 
      passwordHash, 
      resetToken: null, 
      resetExpires: null 
    }
  });
};

export const verifyEmail = async (token) => {
  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
  const user = await prisma.user.findFirst({ 
    where: { verifyToken: hashedToken },
    select: { id: true }
  });

  if (!user) throw new ApiError(400, 'Invalid verification token');
  
  await prisma.user.update({
    where: { id: user.id },
    data: { 
      isVerified: true, 
      verifyToken: null    }
  });
};

export const resendVerificationEmail = async (email) => {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, isVerified: true }
  });

  if (!user) throw new ApiError(404, 'User not found');
  if (user.isVerified) throw new ApiError(400, 'User is already verified');

  const verifyToken = crypto.randomBytes(32).toString('hex');
  const hashedVerifyToken = crypto.createHash('sha256').update(verifyToken).digest('hex');

  await prisma.user.update({
    where: { email },
    data: { verifyToken: hashedVerifyToken }
  });

  const verifyUrl = `${process.env.CLIENT_URL}/verify-email/${verifyToken}`;
  if (process.env.NODE_ENV === 'development') {
    console.log(`\n=== DEV DEBUG: Resend Verify Email URL for ${email} ===`);
    console.log(verifyUrl);
    console.log(`=======================================================\n`);
  }

  sendEmail({
    to: email,
    subject: 'Verify your Nexus account',
    html: `
      <div style="font-family: sans-serif; max-w-md: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #333;">Verify your email</h2>
        <p style="color: #555; line-height: 1.5;">We received a request to resend your verification email. Please verify your email address to get full access to your account.</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${verifyUrl}" style="background-color: #3b82f6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Verify Email</a>
        </div>
        <p style="color: #999; font-size: 12px; margin-top: 20px;">If you didn't request this, you can safely ignore this email.</p>
      </div>
    `,
  })
    .then(info => console.log(`[auth.service] Resend verification email successfully dispatched to ${email}`))
    .catch(err => console.error(`[auth.service] Failed to resend verification email to ${email}:`, err));
};
