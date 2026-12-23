// src/services/tokenService.js
// JWT = JSON Web Token. It's a signed string that proves who the user is.
// After login, we give the user a token. They send it with every request.
// We verify it to know who is making the request — no session/cookie needed.

import jwt, { JwtPayload, SignOptions } from 'jsonwebtoken'

type TokenUser = {
  id: string
  phone: string
  role: string
}

// Create a token with the user's id and role inside it
export function createToken(user: TokenUser) {
  return jwt.sign(
    // "Payload" — what we store inside the token
    {
      userId: user.id,
      phone:  user.phone,
      role:   user.role,
    },
    process.env.JWT_SECRET || '',
    { expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as SignOptions['expiresIn'] }
  )
}

// Decode and verify a token — returns the payload or throws an error
export function verifyToken(token: string): JwtPayload & { userId: string; role: string; phone: string } {
  const payload = jwt.verify(token, process.env.JWT_SECRET || '')
  if (typeof payload === 'string' || typeof payload.userId !== 'string') {
    throw new Error('Invalid token payload')
  }
  return payload as JwtPayload & { userId: string; role: string; phone: string }
  // Throws JsonWebTokenError if tampered
  // Throws TokenExpiredError if expired
}
