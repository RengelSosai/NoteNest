import React, { useState } from "react";
import { Field, Form } from "./Common";
import {
  FieldIcon,
  PasswordField,
  useAccountValidation,
} from "./AccountFields";

export default function Auth({
  hosted,
  inline = false,
  localDemo = false,
  send,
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
  const recoveryParams = new URLSearchParams(location.hash.split("?")[1]);
  const linkToken = !admin ? recoveryParams.get("recovery") : null;
  const [email, setEmail] = useState(linkToken ? recoveryParams.get("email") || "" : "");
  const [method,setMethod] = useState(linkToken ? "link" : "otp");
  const [challenge,setChallenge] = useState(null);
  const [resending,setResending] = useState(false);
  const [step, setStep] = useState(linkToken ? "reset" : "login");
  const validation = useAccountValidation(email, error ? clear : undefined);
  const { issues } = validation;
  const register = step === "register";
  const login = step === "login";
  const recovery = !login && !register;

  function go(next) {
    if (next === "login" && linkToken) { location.hash = "login"; }
    clear();
    setChallenge(null);
    setStep(next);
    validation.clear();
    window.scrollTo(0, 0);
  }
  const titles = {
    login: admin ? "Admin login" : "Student login",
    register: "Create an account",
    recover: "Forgot password?",
    reset: "Reset password",
    sent: "Check your email",
  };
  const actions = {
    login: "Log in",
    register: "Create account",
    recover: "Request code",
    reset: "Reset password",
  };
  let hint = "Use one account to find, request and share notes.";
  if (step === "recover")
    hint =
      admin ? "Recover access using the server recovery code." : "Choose email verification code or recovery link.";
  else if (step === "sent") hint = "Open the recovery link to reset your password.";
  else if (step === "reset")
    hint = linkToken ? "Choose a new password." : "Enter your recovery code and choose a new password.";
  else if (admin) hint = "Enter your admin email and password.";
  else if (register) hint = "Choose Buyer, Seller or both with one email.";
  else if (intent === "upload")
    hint = "Log in to upload notes. Selling requires student ID verification.";
  else if (intent === "buy")
    hint = "Continue to simulated checkout. No real payment will be taken.";
  else if (intent === "request")
    hint = "Log in to finish your request. Requesting notes is free.";
  else if (intent === "resource")
    hint = "After login, you’ll return to this resource.";
  else if (intent === "browse")
    hint = "After login, you’ll return to your search results.";

  async function submit(form, resend=false) {
    const fields = Object.fromEntries(form);
    if (!recovery) {
      if (resend) {
        delete fields.emailCode;
        delete fields.confirmPassword;
      }
      const result = await onLogin({
        ...fields,
        register,
        role: register ? role : admin ? "Admin" : "Student",
        intent,
        both: register && choice === "Both",
      });
      if (result?.emailRequired) {
        setChallenge({...result,resend});
        return false;
      }
      return result;
    }
    if (!admin) { fields.email = email; fields.method = method; if (step === "reset" && linkToken) fields.token = linkToken; }
    const ok = await send(admin && step === "reset" ? "admin-recovery" : step, fields);
    if (ok) {
      if (step === "recover" && method === "link") { go("sent"); }
      else if (step === "reset" && linkToken) { location.hash = "login"; }
      else go(step === "recover" ? "reset" : "login");
    }
    return ok;
  }

  const practiceAddress = (email.split("@")[0].replace(/[^a-zA-Z0-9_-]/g,"").slice(0,40) || "student") + "@example.test";
  const showPractice = false;
  const practiceButton = <button type="button" className="textAction" onClick={()=>{
    setEmail(practiceAddress);
    validation.clear();
    clear();
  }}>Use {practiceAddress} for practice</button>;

  const accountForm = step === "sent" ? (
    <p>If an eligible account exists, a recovery link will be sent. Check your inbox and spam folder. In local demo mode, check the server CMD instead.</p>
  ) : step === "recover" && admin ? (
    <div className="demoMailHint"><strong>Administrator recovery</strong><p>On the server, run <code>npm run admin:recovery</code>. Enter the code within 10 minutes.</p><button type="button" onClick={() => go("reset")}>Enter recovery code</button></div>
  ) : (
    <Form
      key={step}
      submit={challenge ? (register ? "Verify and create account" : "Verify and log in") : step === "recover" ? (method === "otp" ? "Send OTP" : "Send recovery link") : actions[step]}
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
      {step !== "reset" ? (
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
              onChange={(e) => {setChallenge(null); setEmail(e.target.value);}}
            />
          </span>
        </label>
      ) : (
        linkToken ? null : <Field label={admin ? "Administrator recovery code" : "6-digit email verification code"} name="token" />
      )}
      {step === "recover" && !admin && <fieldset className="accountOptions"><legend>Recovery method</legend>{[["otp","Email verification code (OTP)"],["link","Email recovery link"]].map(([value,label])=><label key={value}><input type="radio" name="method" value={value} checked={method===value} onChange={()=>setMethod(value)}/>{label}</label>)}</fieldset>}
      {step === "reset" && !admin && !linkToken && <p>Check your email for the code. It expires in 5 minutes. <button type="button" className="textAction" onClick={()=>go("recover")}>Request another code</button></p>}
      {showPractice && !error && <div className="demoMailHint">
        <strong>Practice mode</strong>
        <p>Email is off. Use a practice address to get a code in Command Prompt.</p>
        {practiceButton}
      </div>}
      {issues.email && (
        <p id="emailError" className="fieldIssue" role="alert">
          Enter a valid email address.
        </p>
      )}
      {step !== "recover" && (
        <>
          <PasswordField
            name="password"
            label={step === "reset" ? "New password" : "Password"}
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
              label={register ? "Confirm password" : "Confirm new password"}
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
      {challenge && (
        <div className="emailChallenge">
          <label>
            Verification code
            <span id="deliveryHint" role="status">
              {challenge.local ? "Find your practice code in the Command Prompt running NoteNest." :
                <>Check your inbox at <strong>{email}</strong>.</>}
              {" "}Expires in 10 minutes.
              {challenge.reused && " Use the last code. You can request another after one minute."}
            </span>
            <input key={String(challenge.resend)} name="emailCode" autoFocus required
              inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code" maxLength={6}
              placeholder="6 digits" aria-describedby="deliveryHint" />
          </label>
          <button type="button" className="textAction" disabled={resending}
            onClick={async e=>{
              const form=e.currentTarget.form;
              form.elements.emailCode.value="";
              form.elements.emailCode.focus();
              setResending(true);
              try {await submit(new FormData(form),true);} finally {setResending(false);}
            }}>
            {resending ? "Requesting code…" : "Request another code"}
          </button>
        </div>
      )}
      {error && (
        <div className="formError" role="alert">
          {error}
          {showPractice && practiceButton}
        </div>
      )}
    </Form>
  );
  if (inline) return <><p>{hint}</p>{accountForm}</>;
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
