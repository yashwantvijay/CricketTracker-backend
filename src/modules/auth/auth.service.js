import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { conflict, notFound, unauthorized } from '../../http/errors.js';

const tokenHash = token => createHash('sha256').update(token).digest('hex');
const passwordHashOptions = {
  type: argon2.argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 1,
};
let dummyPasswordHash;
const publicUser = user => ({
  id: user.id,
  email: user.email,
  ...(user.profile
    ? {
        displayName: user.profile.displayName,
        primaryRole: roleToApi[user.profile.primaryRole] ?? null,
        battingStyle: battingToApi[user.profile.battingStyle] ?? null,
        bowlingStyle: bowlingToApi[user.profile.bowlingStyle] ?? null,
        skillLevel: levelToApi[user.profile.skillLevel] ?? null,
        trainingDays: user.profile.trainingDaysPerWeek,
        trainingMinutes: user.profile.dailyTrainingMinutes,
      }
    : {}),
});

const roleToApi = {
  BATSMAN: 'Batsman',
  BOWLER: 'Bowler',
  ALL_ROUNDER: 'All-rounder',
  WICKETKEEPER: 'Wicketkeeper',
};
const battingToApi = {
  RIGHT_HANDED: 'Right-handed',
  LEFT_HANDED: 'Left-handed',
};
const bowlingToApi = {
  RIGHT_ARM_FAST: 'Right-arm fast',
  LEFT_ARM_FAST: 'Left-arm fast',
  RIGHT_ARM_MEDIUM: 'Right-arm medium',
  LEFT_ARM_MEDIUM: 'Left-arm medium',
  OFF_SPIN: 'Off-spin',
  LEG_SPIN: 'Leg-spin',
  OTHER: 'Other',
};
const levelToApi = {
  BEGINNER: 'Beginner',
  INTERMEDIATE: 'Intermediate',
  ADVANCED: 'Advanced',
};

export class AuthService {
  constructor({ repository, config, clock = () => new Date() }) {
    this.repository = repository;
    this.config = config;
    this.clock = clock;
  }

  async register(input) {
    const passwordHash = await argon2.hash(input.password, passwordHashOptions);
    let user;
    try {
      user = await this.repository.createUser({
        email: input.email,
        passwordHash,
        displayName: input.displayName,
      });
    } catch (error) {
      if (error.code === 'P2002')
        throw conflict('An account with this email already exists');
      throw error;
    }
    return {
      user: publicUser(user),
      tokens: await this.issueTokenPair(user.id),
    };
  }

  async login(input) {
    const user = await this.repository.findUserByEmail(input.email);
    dummyPasswordHash ??= argon2.hash(
      randomBytes(32).toString('hex'),
      passwordHashOptions,
    );
    const storedHash = user?.passwordHash || (await dummyPasswordHash);
    const matches = await argon2
      .verify(storedHash, input.password)
      .catch(() => false);
    if (!user || !matches) throw unauthorized('Email or password is incorrect');
    return {
      user: publicUser(user),
      tokens: await this.issueTokenPair(user.id),
    };
  }

  async issueTokenPair(userId, familyId = randomUUID()) {
    const accessToken = jwt.sign(
      { type: 'access' },
      this.config.accessTokenSecret,
      {
        algorithm: 'HS256',
        subject: userId,
        issuer: this.config.jwtIssuer,
        audience: this.config.jwtAudience,
        expiresIn: this.config.accessTokenTtl,
      },
    );
    const refreshToken = randomBytes(32).toString('base64url');
    const now = this.clock();
    await this.repository.createRefreshToken({
      userId,
      familyId,
      tokenHash: tokenHash(refreshToken),
      expiresAt: new Date(
        now.getTime() + this.config.refreshTokenTtlDays * 86400000,
      ),
    });
    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: this.config.accessTokenTtl,
    };
  }

  async refresh(rawToken) {
    const nextToken = randomBytes(32).toString('base64url');
    const now = this.clock();
    const result = await this.repository.rotateRefreshToken({
      tokenHash: tokenHash(rawToken),
      now,
      nextToken: {
        tokenHash: tokenHash(nextToken),
        expiresAt: new Date(
          now.getTime() + this.config.refreshTokenTtlDays * 86400000,
        ),
      },
    });
    if (result.status !== 'ROTATED')
      throw unauthorized(
        'Refresh token is invalid, expired, or has already been used',
      );
    const accessToken = jwt.sign(
      { type: 'access' },
      this.config.accessTokenSecret,
      {
        algorithm: 'HS256',
        subject: result.userId,
        issuer: this.config.jwtIssuer,
        audience: this.config.jwtAudience,
        expiresIn: this.config.accessTokenTtl,
      },
    );
    return {
      accessToken,
      refreshToken: nextToken,
      tokenType: 'Bearer',
      expiresIn: this.config.accessTokenTtl,
    };
  }

  async logout(userId, rawToken) {
    await this.repository.revokeRefreshToken(
      tokenHash(rawToken),
      userId,
      this.clock(),
    );
    return { loggedOut: true };
  }

  async logoutAll(userId) {
    await this.repository.revokeAllForUser(userId, this.clock());
    return { loggedOut: true };
  }

  async currentUser(userId) {
    const user = await this.repository.findUserById(userId);
    if (!user) throw notFound('User not found');
    return publicUser(user);
  }
}

export { publicUser, tokenHash };
