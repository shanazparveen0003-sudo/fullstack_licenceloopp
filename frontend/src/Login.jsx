
import { useState } from "react";
import "./Login.css";
import Register from "./Register";
import ForgotPassword from "./ForgotPassword";
function Login({ onLogin }) {
    const [showPassword, setShowPassword] = useState(false);

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showRegister, setShowRegister] = useState(false);
    const [showForgot, setShowForgot] = useState(false);
    const handleLogin = (e) => {
        e.preventDefault();

        if (!email || !password) {
            alert("Please enter your email and password.");
            return;
        }

        onLogin();
    };
    if (showRegister) {
        return <Register />;
    }

    if (showForgot) {
        return <ForgotPassword />;
    }

    return (
        <div className="login-container">
            <div className="login-left">
                <h1>License<span>Loop</span></h1>

                <div className="login-message">
                    <h2>Manage Your Software Licenses Smarter.</h2>
                    <p>
                        Track licenses, monitor renewals and manage
                        your software assets in one place.
                    </p>
                </div>

                <div className="login-footer">
                    © 2026 LicenseLoop. All rights reserved.
                </div>
            </div>

            <div className="login-right">
                <div className="login-card">
                    <h2>Welcome Back!</h2>
                    <p className="login-subtitle">
                        Sign in to your LicenseLoop account
                    </p>

                    <form onSubmit={handleLogin}>
                        <label>Email Address</label>
                        <input
                            type="email"
                            placeholder="Enter your email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />

                        <label>Password</label>

                        <div className="password-box">
                            <input
                                type={showPassword ? "text" : "password"}
                                placeholder="Enter your password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                            />

                            <button
                                type="button"
                                className="password-toggle"
                                onClick={() => setShowPassword(!showPassword)}
                            >
                                {showPassword ? "Hide" : "Show"}
                            </button>
                        </div>

                        <div className="login-options">
                            <label className="remember-label">
                                <input type="checkbox" />
                                Remember me
                            </label>

                            <a
                                href="#"
                                onClick={(e) => {
                                    e.preventDefault();
                                    setShowForgot(true);
                                }}
                            >
                                Forgot Password?
                            </a>
                        </div>

                        <button type="submit" className="login-button">
                            Sign In
                        </button>
                    </form>

                    <p className="signup-text">
                        Don't have an account?{" "}
                        <a
                            href="#"
                            onClick={(e) => {
                                e.preventDefault();
                                setShowRegister(true);
                            }}
                        >
                            Create Account
                        </a>
                    </p>
                </div>
            </div>
        </div>
    );
}

export default Login;
