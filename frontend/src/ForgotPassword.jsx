
import { useState } from "react";

function ForgotPassword() {
  const [email, setEmail] = useState("");

  const handleReset = (e) => {
    e.preventDefault();

    if (!email) {
      alert("Please enter your email address.");
      return;
    }

    alert("Password reset feature will be connected to Django backend.");
  };

  return (
    <div className="login-container">
      <div className="login-box">
        <h1>Forgot Password?</h1>
        <p>Enter your email address to reset your password.</p>

        <form onSubmit={handleReset}>
          <label>Email Address</label>

          <input
            type="email"
            placeholder="Enter your registered email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <button type="submit">
            Send Reset Link
          </button>
        </form>
      </div>
    </div>
  );
}

export default ForgotPassword;
