"use client";

import { useState } from "react";
import { signIn } from "./actions";

export default function LoginForm({
  error,
}: {
  error?: string;
}) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={signIn} className="login-form">
      {error && (
        <div role="alert" className="login-error">
          <span>!</span>
          {error}
        </div>
      )}

      <div className="login-field">
        <label htmlFor="email">WORK EMAIL</label>
        <div className="login-input-wrap">
          <span className="input-icon">@</span>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            placeholder="name@company.com"
            required
          />
        </div>
      </div>

      <div className="login-field">
        <label htmlFor="password">PASSWORD</label>
        <div className="login-input-wrap">
          <span className="input-icon password-icon">◆</span>
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            required
          />
          <button
            type="button"
            className="password-toggle"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? "HIDE" : "SHOW"}
          </button>
        </div>
      </div>

      <button type="submit" className="login-submit">
        <span>Sign in to dashboard</span>
        <span className="submit-arrow">→</span>
      </button>
    </form>
  );
}
