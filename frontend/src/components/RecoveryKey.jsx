import React, {useState} from "react";
import {browserSupportsWebAuthn, startRegistration, startAuthentication} from "@simplewebauthn/browser";
import api from "../api";
import {Form} from "./Common";
import {PasswordField, useAccountValidation} from "./AccountFields";

function explain(error) {
  if (error.name==="NotAllowedError" || error.name==="AbortError" || error.name==="WebAuthnError") {
    return "Passkey verification was cancelled or unavailable. Try again on the device where you saved your passkey.";
  }
  return error.message;
}

export function RecoveryKeySetting({enabled,send}) {
  const [problem,show] = useState("");
  if (!browserSupportsWebAuthn() && !enabled) return <p>Use a browser that supports passkeys to set up recovery.</p>;
  return <Form key={String(enabled)} submit={enabled?"Remove recovery passkey":"Set up recovery passkey"}
    onSend={async form=>{
      show("");
      try {
        const current=form.get("current");
        if (enabled) return await send("passkey/remove",{current},undefined,"Recovery passkey removed.");
        const {options,nonce}=await api("passkey/enroll",{current});
        const response=await startRegistration({optionsJSON:options});
        return await send("passkey/save",{nonce,response},undefined,"Recovery passkey saved.");
      } catch(error) {show(explain(error)); return false;}
    }}>
    <p>{enabled ? "Your passkey can reset your NoteNest password without email access. Remove it if you no longer trust that device."
      : "Save a passkey on your own device. If you lose access to email, use your device PIN, fingerprint or face unlock to reset your NoteNest password."}</p>
    <p>After changing your password in Profile or by email, set up your recovery passkey again.</p>
    <PasswordField name="current" label="Current password" />
    {problem && <p role="alert" className="formError">{problem}</p>}
  </Form>;
}

export function OtherRecovery({admin,enabled,back}) {
  const [reset,setReset]=useState(false);
  const [done,setDone]=useState(false);
  const [problem,show]=useState("");
  const validation=useAccountValidation("",()=>show(""));
  if (done) return <div role="status">
    <p>Your password has changed. Sign in with your new password.</p>
    <button type="button" onClick={back}>Back to login</button>
  </div>;
  if (reset) return <Form validation={validation} submit="Reset with passkey" onSend={async form=>{
    show("");
    try {
      const {options,nonce}=await api("passkey/start",{admin:!!admin});
      const response=await startAuthentication({optionsJSON:options});
      await api("passkey/reset",{admin:!!admin,nonce,response,password:form.get("password")});
      setDone(true);
      return true;
    } catch(error) {show(explain(error)); return false;}
  }}>
    <p>Choose a new NoteNest password, then select the passkey for the account you want to recover.</p>
    <PasswordField name="password" label="New password" newPassword issue={validation.issues.password}/>
    <PasswordField name="confirmPassword" label="Confirm new password" newPassword issue={validation.issues.confirmPassword}/>
    {problem && <p className="formError" role="alert">{problem}</p>}
    <button type="button" className="textAction" onClick={()=>{show("");setReset(false);}}>Other recovery options</button>
  </Form>;
  return <div className="otherRecovery">
    {enabled && browserSupportsWebAuthn() && <>
      <button className="useKey" type="button" onClick={()=>setReset(true)}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="7" cy="12" r="5"/><path d="M12 12h10m-3 0v4m-4-4v3"/></svg>
        Use a recovery passkey
      </button>
      <p>Use a passkey you previously saved in Profile.</p>
    </>}
    <div className="mailProviders">
      <strong>Recover your email account</strong>
      <p>Choose your provider. Once you regain access, request a NoteNest reset link.</p>
      <div className="providerLinks">
        <a target="_blank" rel="noopener noreferrer" href="https://accounts.google.com/signin/recovery">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285f4" d="M1.6 21H5V10.7L0 7v12.4A1.6 1.6 0 0 0 1.6 21"/>
            <path fill="#34a853" d="M19 21h3.4a1.6 1.6 0 0 0 1.6-1.6V7l-5 3.7Z"/>
            <path fill="#fbbc04" d="M19 5.25V12l5-3.75V5.5a2.5 2.5 0 0 0-4-2L19 4.25Z"/>
            <path fill="#ea4335" d="M5 12V4.25l7 5.25 7-5.25V12l-7 5.25Z"/>
            <path fill="#c5221f" d="M0 5.5v2.75L5 12V4.25L4 3.5a2.5 2.5 0 0 0-4 2"/>
          </svg>
          Gmail
        </a>
        <a target="_blank" rel="noopener noreferrer" href="https://account.live.com/password/reset">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect fill="#0364b8" x="5" y="1.5" width="17" height="17" rx="1.5"/>
            <path fill="#28a8ea" d="M7 5h7v6H7z"/><path fill="#50d9ff" d="M14 5h8v6h-8z"/>
            <path fill="#0078d4" d="M7 10h15v10H7z"/>
            <path fill="#0a2767" d="m5 10 9 5.5 10-5.5v10H5z"/>
            <path fill="#1490df" d="M24 10v11a1.5 1.5 0 0 1-1.5 1.5H6L24 10Z"/>
            <path fill="#28a8ea" d="M5 10v11a1.5 1.5 0 0 0 1.5 1.5h16.2L5 10Z"/>
            <rect fill="#0555a6" x="0" y="5.8" width="13.5" height="13.5" rx="1.4"/>
            <ellipse cx="6.75" cy="12.5" rx="3.05" ry="3.75" fill="none" stroke="white" strokeWidth="1.85"/>
          </svg>
          Outlook
        </a>
        <a target="_blank" rel="noopener noreferrer" href="https://login.yahoo.com/forgot">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="#6001d2">
            <path d="M0 6h5.2l2.6 6.4 2.6-6.4h5.1L8.4 22H3.2l2.1-4.5zM19 2h5l-5.2 12h-4.6z"/>
            <circle cx="15.3" cy="18.3" r="2.65"/>
          </svg>
          Yahoo
        </a>
        <a target="_blank" rel="noopener noreferrer" href="https://iforgot.apple.com/">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#1587eb" d="M5.4 19.5a5.3 5.3 0 0 1-.6-10.6 7.3 7.3 0 0 1 14.1 1.3A4.7 4.7 0 0 1 19 19.5z"/>
            <circle cx="12" cy="10.8" r="7.1" fill="#55b6ff"/><path fill="#1587eb" d="M4 19a6 6 0 0 1 11-3.5 4.6 4.6 0 0 1 8.3 1.3 4.8 4.8 0 0 1-4.4 2.7H5z"/>
          </svg>
          iCloud
        </a>
      </div>
    </div>
  </div>;
}
