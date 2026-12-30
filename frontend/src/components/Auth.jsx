import React, { useState } from "react";
import api from "../api";
import {OtherRecovery} from "./RecoveryKey";
import { Field, Form } from "./Common";
import {
  FieldIcon,
  PasswordField,
  useAccountValidation,
} from "./AccountFields";

export default function Auth({
  inline = false,
  recoveryOptions,
  error,
  clear,
  admin,
  alternateLink,
  moduleCode,
  moduleSubject,
  requestKind,
  intent,
  onLogin,
}) {
  const initialRole = intent === "upload" ? "Seller" : "Buyer";
  const [choice, setChoice] = useState(initialRole);
  const role = choice === "Both" ? initialRole : choice;
  const [email, setEmail] = useState("");
  const [step, setStep] = useState("login");
  const [status, setStatus] = useState("");
  const [problem, setProblem] = useState("");
  const validation = useAccountValidation(email, error ? clear : undefined);
  const { issues } = validation;
  const register = step === "register";
  const login = step === "login";
  const recovery = !login && !register;
  const delivery = admin ? recoveryOptions?.admin : recoveryOptions?.student;
  const review = delivery === "review";
  const [requestedReview, setRequestedReview] = useState(false);

  function go(next) {
    clear();
    setProblem("");
    setStep(next);
    validation.clear();
    window.scrollTo(0, 0);
  }
  const titles = {
    login: admin ? "Admin login" : "Student login",
    register: "Create an account",
    recover: "Forgot password?",
    other: "Account recovery",
    sent: requestedReview ? "Request submitted" : "Reset link requested",
  };
  const actions = {
    login: "Log in",
    register: "Create account",
    recover: review ? "Request password reset" : "Send reset link",
  };
  let hint = "Use one account to find, request and share notes.";
  if (step === "other") hint = "Choose another way to recover your account.";
  else if (step === "recover") {
    if (review) hint = "Enter your account email. The admin will review your request before sending a reset link.";
    else if (delivery === "owner") hint = "Use a saved recovery passkey or contact the site owner for help.";
    else hint = "Enter your account email to request a one-time reset link.";
  } else if (step === "sent") hint = requestedReview
    ? "Your password stays the same until you choose a new one."
    : "The link expires in 15 minutes.";
  else if (admin) hint = "Enter your admin email and password.";
  else if (register) hint = "Choose Buyer, Seller or both with one email.";
  else if (intent === "upload")
    hint = "Log in to upload notes. Selling requires student ID verification.";
  else if (intent === "buy")
    hint = "Log in to check out with your NoteNest balance.";
  else if (intent === "request")
    hint = "Log in to finish your request. Requesting notes is free.";
  else if (intent === "resource")
    hint = "After login, you’ll return to this resource.";
  else if (intent === "browse")
    hint = "After login, you’ll return to your search results.";

  async function submit(form) {
    setProblem("");
    if (!recovery) return onLogin({
      ...Object.fromEntries(form), register, intent,
      role: register ? role : admin ? "Admin" : "Student",
      both: register && choice === "Both",
    });
    try {
      const result = await api("recover", {email, admin:!!admin});
      setRequestedReview(!!result.review);
      setStatus(result.message);
      go("sent");
      return true;
    } catch (e) {
      setProblem(e.message);
      return false;
    }
  }

  const accountForm = step === "other" ? (
    <OtherRecovery enabled={recoveryOptions?.passkey} admin={admin} back={()=>go("login")}/>
  ) : step === "recover" && delivery === "owner" ? (
    inline && <button onClick={() => go("login")}>Back to login</button>
  ) : step === "sent" ? (
    <div role="status">
      <p>{status}</p>
      {inline && <button onClick={() => go("login")}>Back to login</button>}
    </div>
  ) : (
    <Form
      key={step}
      submit={actions[step]}
      validation={validation}
      onSend={form => submit(form)}
    >
      {register && (
        <fieldset className="accountOptions">
          <legend>Account type</legend>
          {["Buyer", "Seller", "Both"].map(option => (
            <label key={option}>
              <input type="radio" name="role" value={option}
                checked={choice === option} onChange={() => {
                  clear();
                  validation.clear();
                  setChoice(option);
                }} />
              {option === "Both" ? "Buyer and Seller" : option + " only"}
            </label>
          ))}
          <p>{choice === "Both" ? "You can switch between buying and selling after login." : "You can add another role later in Profile."}</p>
        </fieldset>
      )}
      {register && <Field name="name" label="Full name" />}
        <label>
          Email address
          <span className="entryField">
            <FieldIcon path="M3 5h18v14H3zM3 6l9 7 9-7" />
            <input
              name="email"
              required
              type="email"
              placeholder="you@gmail.com"
              autoComplete="email"
              aria-describedby={issues.email ? "emailError" : undefined}
              aria-invalid={!!issues.email}
              value={email}
              onChange={(e) => {setProblem(""); setEmail(e.target.value);}}
            />
          </span>
        </label>
      {issues.email && (
        <p id="emailError" className="fieldIssue" role="alert">
          {issues.email}
        </p>
      )}
      {step !== "recover" && (
        <>
          <PasswordField
            name="password"
            label="Password"
            issue={issues.password}
            newPassword={!login}
          >
            {login && (
              <button
                className="textAction forgotPassword"
                type="button"
                onClick={() => go("recover")}
              >
                Forgot password?
              </button>
            )}
          </PasswordField>
          {!login && (
            <PasswordField
              name="confirmPassword"
              label="Confirm password"
              issue={issues.confirmPassword}
              newPassword
            />
          )}
        </>
      )}
      {choice !== "Buyer" && register && (
        <p className="sellerHint">
          Selling requires student ID verification.
        </p>
      )}
      {(problem || error) && <div className="formError" role="alert">{problem || error}</div>}
      {inline && recovery && <button type="button" onClick={() => go("login")}>Back to login</button>}
    </Form>
  );
  const alternative = step==="recover" || step==="sent" ?
    <button type="button" className="textAction recoveryAlternative" onClick={()=>go("other")}>
      {admin ? "Other recovery options" : "Can’t access your email?"}
    </button> : step==="other" ?
    <button type="button" className="textAction recoveryAlternative" onClick={()=>go("recover")}>Back to password recovery</button> : null;
  if (inline) return <><p>{hint}</p>{accountForm}{alternative}</>;
  return (
    <main className="loginPage">
      <div className="loginPanel">
        <StudentPortrait />
        <h1>{titles[step]}</h1>
        <p className="loginHint">{hint}</p>
        {!recovery && intent === "request" && moduleCode && (
          <div className="requestContext">
            <span>
              Request for <b>{moduleCode}</b>
            </span>
            {(moduleSubject || requestKind) && (
              <div>
                {[moduleSubject, requestKind].filter(Boolean).join(" · ")}
              </div>
            )}
          </div>
        )}
        {accountForm}
        {alternative}
        {login ? (
          !admin && (
            <p className="loginFooter">
              New to NoteNest?{" "}
              <button
                type="button"
                className="textAction"
                onClick={() => go("register")}
              >
                Create account
              </button>
            </p>
          )
        ) : (
          <p className="loginFooter">
            <button
              type="button"
              className="textAction"
              onClick={() => go("login")}
            >
              Back to log in
            </button>
          </p>
        )}
        {login && (
          <div className="loginAlternative">
            <a href={alternateLink}>
              {admin ? "Back to student login" : "Admin login"}
            </a>
          </div>
        )}
      </div>
    </main>
  );
}

function StudentPortrait() {
  const portrait = React.useRef(null);
  React.useEffect(() => {
    const svg = portrait.current;
    const irises = svg.querySelectorAll(".iris");
    const move = ({clientX, clientY}) => {
      const box = svg.getBoundingClientRect();
      if (!box.width || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const dx = clientX - box.left - box.width * .515;
      const dy = clientY - box.top - box.height * .375;
      const scale = Math.max(55, Math.hypot(dx,dy));
      for (const [index, iris] of irises.entries())
        iris.style.transform = `translate(${(index ? -10 : 10)*dx/scale}px,${6*dy/scale}px)`;
    };
    const reset = () => irises.forEach(iris => iris.style.removeProperty("transform"));
    window.addEventListener("pointermove",move);
    window.addEventListener("blur",reset);
    document.documentElement.addEventListener("pointerleave",reset);
    return () => {
      window.removeEventListener("pointermove",move);
      window.removeEventListener("blur",reset);
      document.documentElement.removeEventListener("pointerleave",reset);
    };
  }, []);
  return (
    <svg ref={portrait} className="loginPortrait" aria-hidden="true" viewBox="0 0 1254 1254">
      <defs>
        <clipPath id="studentEye">
          <path d="M-28 -6 Q0 -26 28 0 Q8 27 -28 -6"/>
        </clipPath>
      </defs>
      <g className="faceEyes">
        {["translate(595 456) rotate(19)", "translate(695 480) scale(-.88 .91) rotate(-8)"].map(pose => (
          <g key={pose} transform={pose}>
            <ellipse rx="30" ry="19" fill="#e49057"/>
            <path d="M-29 -5 Q-3 25 27 1" stroke="#30180e" strokeWidth="4" fill="none"/>
            <g className="eyesOpen">
              <g clipPath="url(#studentEye)">
                <rect x="-30" y="-20" width="60" height="40" fill="#fff5df"/>
                <g className="iris">
                  <circle r="15" fill="#412416"/>
                  <circle r="10" fill="#22130d"/>
                  <circle cx="-5" cy="-5" r="3.5" fill="#fff"/>
                </g>
              </g>
              <path d="M-34 -9 L-27 -6 Q0 -26 28 0" stroke="#29160d" strokeWidth="6" strokeLinecap="round" fill="none"/>
            </g>
          </g>
        ))}
      </g>
    </svg>
  );
}

// A recovery link also works if another account is already signed in.
// Keep the bearer token in memory only and remove it from browser history.
export function RecoveryRoute({children}) {
  const [link, setLink] = useState(() => readLink());
  const [error,setError] = useState("");
  const [done,setDone] = useState(false);
  const validation = useAccountValidation("", () => setError(""));
  function readLink() {
    return location.hash.startsWith("#reset-password?")
      ? new URLSearchParams(location.hash.split("?")[1]) : null;
  }
  React.useEffect(() => {
    function navigate() {
      setError("");
      setDone(false);
      setLink(readLink());
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  React.useEffect(() => {
    if (link) history.replaceState(null, "", location.pathname + location.search);
  }, [link]);
  if (!link) return children;
  const admin = link.get("admin") === "1";
  return <main className="loginPage">
    <div className="loginPanel">
      <StudentPortrait />
      <h1>{done ? "Password changed" : "Reset password"}</h1>
      {done ? <p role="status">You can now log in with your new password.</p> :
        <Form validation={validation} submit="Reset password" onSend={async form => {
          try {
            await api("reset", {token:link.get("token"), password:form.get("password"), admin});
            setDone(true);
            return true;
          } catch(e) { setError(e.message); return false; }
        }}>
          <PasswordField name="password" label="New password" newPassword issue={validation.issues.password}/>
          <PasswordField name="confirmPassword" label="Confirm new password" newPassword issue={validation.issues.confirmPassword}/>
          {error && <p role="alert" className="formError">{error}</p>}
        </Form>}
      <p className="loginFooter"><a href={admin ? "#admin-login" : "#login"}>Back to login</a></p>
    </div>
  </main>;
}
