import { inject, injectable } from "inversify";
import { ObjectId } from "mongodb";
import {
  BadRequestError,
  ForbiddenError,
  HttpError,
  NotFoundError,
  UnauthorizedError,
} from "routing-controllers";
import { GLOBAL_TYPES } from "../../../types.js";
import type {
  IUserRepository,
  UserRecord,
} from "../../../shared/database/interfaces/IUserRepository.js";
import type { IAuthRepository } from "../../../shared/database/interfaces/IAuthRepository.js";
import type {
  IAuthService,
  AuthTokenResponse,
} from "../interfaces/IAuthService.js";
import type {
  RegisterDto,
  LoginDto,
} from "../classes/validators/AuthValidators.js";
// Added by AI: Replaced utils/crypto with jsonwebtoken, bcryptjs, and getJwtSecret
import jwt, { type JwtPayload } from "jsonwebtoken";
import { getJwtSecret } from "../../../config/index.js";
import { UserRole } from "../../../shared/interfaces/model.js";
import { AUTH_TYPES } from "../types.js";
import { IEmailService } from "../interfaces/IEmailService.js";
import { createHash, randomInt, randomUUID } from "crypto";
import bcrypt from "bcryptjs";

// Added by AI: Token TTL constants moved into AuthService (after removing utils/crypto.ts)
const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;
const BCRYPT_SALT_ROUNDS = 12;

@injectable()
export class AuthService implements IAuthService {
  private readonly otpExpiryMinutes = 5;
  constructor(
    @inject(GLOBAL_TYPES.UserRepository)
    private readonly userRepository: IUserRepository,
    @inject(GLOBAL_TYPES.AuthRepository)
    private readonly authRepository: IAuthRepository,
    @inject(AUTH_TYPES.EmailService)
    private readonly emailService: IEmailService,
  ) {}

  // Added by AI: Deterministic SHA-256 hash for looking up stored session/reset tokens in MongoDB
  private hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  // Added by AI: Sign a JWT refresh token with a unique jti so rotated tokens are always distinct
  private signRefreshToken(user: UserRecord): string {
    return jwt.sign(
      {
        sub: user._id.toString(),
        email: user.email,
        role: user.role,
        type: "refresh",
        jti: randomUUID(),
      },
      getJwtSecret(),
      {
        algorithm: "HS256",
        expiresIn: REFRESH_TOKEN_TTL_SECONDS,
      },
    );
  }

  private publicUser(user: UserRecord): AuthTokenResponse["user"] {
    return {
      id: user._id.toString(),
      email: user.email,
      username: user.username,
      role: user.role,
      verified: user.verified,
    };
  }

  private async genrateOtpAndSendEmail(
    user: UserRecord,
    email: string,
  ): Promise<void> {
    const otp = randomInt(100000, 999999).toString();
    const otpHash = await bcrypt.hash(otp, 12);
    const otpExpiry = new Date(Date.now() + this.otpExpiryMinutes * 60 * 1000);

    await this.userRepository.updateOtpData(user._id, otpHash, otpExpiry);

    // Send verification OTP email
    const subject = "Verify your SynthCode account";

    const body = `
Hello ${user.username},

Thank you for registering with SynthCode.

Your email verification OTP is: ${otp}

This OTP will expire in ${this.otpExpiryMinutes} minutes.

If you did not create this account, please ignore this email.

Regards,
SynthCode Team
  `.trim();

    const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto;">
      <h2>Welcome to SynthCode, ${user.username}!</h2>
      <p>Thank you for registering. Please use the OTP below to verify your email address.</p>

      <div style="
        font-size: 28px;
        font-weight: bold;
        letter-spacing: 8px;
        padding: 16px;
        background: #f4f4f4;
        text-align: center;
        border-radius: 8px;
        margin: 24px 0;
      ">
        ${otp}
      </div>

      <p>This OTP will expire in <strong>${this.otpExpiryMinutes} minutes</strong>.</p>
      <p>If you did not create this account, please ignore this email.</p>

      <p>Regards,<br />SynthCode Team</p>
    </div>
  `;

    await this.emailService.sendMail(email, subject, body, html);
  }

  // private async enqueueEmail(
  //   to: string,
  //   template: "verify_email" | "reset_password",
  //   data: Record<string, string>,
  // ): Promise<void> {
  //   await this.authRepository.enqueueEmail({
  //     to,
  //     template,
  //     data,
  //     createdAt: new Date(),
  //     status: "pending",
  //   });
  // }

  private async consumeEmailOtp(
    user: UserRecord,
    email: string,
    otp: string,
  ): Promise<void> {
    if (user.email !== email.trim().toLowerCase()) {
      throw new BadRequestError("Email does not match the registered email");
    }
    if (!user.otpHash || !user.otpExpiry) {
      throw new UnauthorizedError("No OTP found for this user");
    }
    if (new Date() > user.otpExpiry) {
      throw new UnauthorizedError("OTP has expired");
    }
    const isOtpValid = await bcrypt.compare(otp, user.otpHash);
    if (!isOtpValid) {
      throw new UnauthorizedError("Invalid OTP");
    }
    // Mark user as verified and clear OTP data
    await this.userRepository.markVerified(user._id, new Date());
  }

  async register(input: RegisterDto): Promise<{ message: string }> {
    const email = input.email.trim().toLowerCase();
    const username = input.username.trim();

    const existing = await this.userRepository.findByEmailOrUsername(
      email,
      username,
    );
    if (existing) {
      throw new HttpError(409, "Email or username is already registered");
    }

    const now = new Date();
    let user: UserRecord;

    try {
      user = await this.userRepository.createAuthUser({
        email,
        username,
        // Added by AI: Hash password directly with bcrypt
        password: await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS),
        verified: false,
        role: UserRole.USER,
        isBlocked: false,
        createdAt: now,
        updatedAt: now,
        otpHash: null,
        otpExpiry: null,
      });
    } catch (error) {
      if (error instanceof Error && error.name === "RepositoryConflictError") {
        throw new HttpError(409, "Email or username is already registered");
      }
      throw error;
    }

    // Generate and store OTP and send it...
    await this.genrateOtpAndSendEmail(user, email);

    return {
      message:
        "Account created. Please check your email for the verification OTP.",
    };
  }

  async verifyEmail(email: string, otp: string): Promise<{ message: string }> {
    const requiredEmail = email.trim().toLowerCase();
    const user = await this.userRepository.findByEmailOrUsername(requiredEmail);
    if (!user) {
      throw new UnauthorizedError("No account with this linked email....");
    }
    try {
      await this.consumeEmailOtp(user, requiredEmail, otp);
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        throw new UnauthorizedError(error.message);
      }
      throw error;
    }
    await this.userRepository.updateOtpData(user._id, null, null);
    return { message: "Email verified successfully. You can now log in." };
  }

  async resendOtp(emailInput: string): Promise<{ message: string }> {
    const email = emailInput.trim().toLowerCase();
    const user = await this.userRepository.findByEmail(email);
    if (!user) {
      throw new NotFoundError("No account found with this email");
    }
    if (user.verified) {
      throw new BadRequestError("Email is already verified");
    }
    await this.genrateOtpAndSendEmail(user, email);
    return { message: "Verification OTP has been resent to your email" };
  }

  async login(input: LoginDto): Promise<AuthTokenResponse> {
    const user = await this.userRepository.findByEmail(
      input.email.trim().toLowerCase(),
    );
    // Added by AI: Compare password directly with bcrypt
    if (!user || !(await bcrypt.compare(input.password, user.password))) {
      throw new UnauthorizedError("Invalid email or password");
    }
    if (!user.verified) {
      await this.genrateOtpAndSendEmail(user, user.email);
      throw new UnauthorizedError(
        "Email not verified. A new OTP has been sent to your email.",
      );
    }

    if (user.isBlocked)
      throw new ForbiddenError("This account has been blocked");

    // Added by AI: Issue JWT refresh token and store its hash in auth_sessions
    const refreshToken = this.signRefreshToken(user);
    await this.authRepository.createSession({
      userId: user._id,
      tokenHash: this.hashToken(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000),
      createdAt: new Date(),
    });
    return this.issueTokens(user, refreshToken);
  }

  private issueTokens(
    user: UserRecord,
    refreshToken: string,
  ): AuthTokenResponse {
    // Added by AI: Sign JWT access token directly using jsonwebtoken (HS256)
    const accessToken = jwt.sign(
      {
        sub: user._id.toString(),
        email: user.email,
        role: user.role,
        type: "access",
      },
      getJwtSecret(),
      {
        algorithm: "HS256",
        expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      },
    );

    return {
      accessToken,
      refreshToken,
      tokenType: "Bearer",
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      user: this.publicUser(user),
    };
  }

  async refresh(rawRefreshToken: string): Promise<AuthTokenResponse> {
    // Added by AI: Verify refresh JWT signature, algorithm, type, and expiration before rotating session
    try {
      const decoded = jwt.verify(rawRefreshToken, getJwtSecret(), {
        algorithms: ["HS256"],
      }) as JwtPayload & { type?: string };
      if (typeof decoded === "string" || decoded.type !== "refresh") {
        throw new UnauthorizedError("Refresh token is invalid or expired");
      }
    } catch {
      throw new UnauthorizedError("Refresh token is invalid or expired");
    }

    const oldHash = this.hashToken(rawRefreshToken);
    const session = await this.authRepository.findActiveSession(
      oldHash,
      new Date(),
    );
    if (!session)
      throw new UnauthorizedError("Refresh token is invalid or expired");

    const user = await this.userRepository.findById(session.userId);
    if (!user || !user.verified || user.isBlocked) {
      throw new UnauthorizedError("Account is unavailable");
    }

    // Added by AI: Sign a new JWT refresh token on rotation
    const newRefreshToken = this.signRefreshToken(user);
    const rotated = await this.authRepository.rotateSession(
      session._id,
      oldHash,
      this.hashToken(newRefreshToken),
      new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000),
    );
    if (!rotated)
      throw new UnauthorizedError("Refresh token has already been used");
    return this.issueTokens(user, newRefreshToken);
  }

  async logout(rawRefreshToken: string): Promise<{ message: string }> {
    await this.authRepository.revokeSession(
      this.hashToken(rawRefreshToken),
      new Date(),
    );
    return { message: "Logged out successfully" };
  }

  // async forgotPassword(emailInput: string): Promise<{ message: string }> {
  //   const user = await this.userRepository.findByEmail(
  //     emailInput.trim().toLowerCase(),
  //   );
  //   const generic =
  //     "If the account exists, password reset instructions will be sent.";
  //   if (!user || !user.verified || user.isBlocked) return { message: generic };

  //   await this.authRepository.deleteTokens(user._id, "password_reset");
  //   const token = createOpaqueToken();
  //   await this.authRepository.createToken({
  //     userId: user._id,
  //     tokenHash: hashToken(token),
  //     purpose: "password_reset",
  //     expiresAt: new Date(Date.now() + PASSWORD_RESET_TOKEN_TTL_MS),
  //     createdAt: new Date(),
  //   });
  //   await this.enqueueEmail(user.email, "reset_password", {
  //     token,
  //     username: user.username,
  //   });
  //   return { message: generic };
  // }

  async resetPassword(
    token: string,
    newPassword: string,
  ): Promise<{ message: string }> {
    const record = await this.authRepository.findActiveToken(
      this.hashToken(token),
      "password_reset",
      new Date(),
    );
    if (!record)
      throw new UnauthorizedError("Password reset token is invalid or expired");

    const consumed = await this.authRepository.consumeToken(
      record._id,
      new Date(),
    );
    if (!consumed)
      throw new UnauthorizedError("Password reset token has already been used");

    const changed = await this.userRepository.updatePassword(
      record.userId,
      // Added by AI: Hash new password directly with bcrypt
      await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS),
      new Date(),
    );
    if (!changed) throw new NotFoundError("User not found");

    await this.authRepository.revokeSessionsForUser(record.userId, new Date());
    return { message: "Password updated. Please log in again." };
  }

  async getProfile(userId: string): Promise<Record<string, unknown>> {
    if (!ObjectId.isValid(userId)) throw new UnauthorizedError("Invalid user");
    const user = await this.userRepository.findById(new ObjectId(userId));
    if (!user) throw new NotFoundError("User not found");

    const { password: _password, _id, otpHash, otpExpiry, ...safe } = user;
    return { ...safe, id: _id.toString() };
  }

  async updateProfile(
    userId: string,
    usernameInput: string,
  ): Promise<{ message: string }> {
    if (!ObjectId.isValid(userId)) throw new UnauthorizedError("Invalid user");
    try {
      const updated = await this.userRepository.updateUsername(
        new ObjectId(userId),
        usernameInput.trim(),
        new Date(),
      );
      if (!updated) throw new NotFoundError("User not found");
      return { message: "Profile updated successfully" };
    } catch (error) {
      if (error instanceof Error && error.name === "RepositoryConflictError") {
        throw new HttpError(409, "Username is already taken");
      }
      throw error;
    }
  }
}
