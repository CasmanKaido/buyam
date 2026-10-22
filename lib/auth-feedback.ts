function errorCode(error:unknown){
 return error&&typeof error==='object'&&'code' in error&&typeof error.code==='string'?error.code:'';
}
export function callbackFailure(error:unknown):'browser'|'link'{
 return ['bad_code_verifier','pkce_code_verifier_not_found','flow_state_not_found','flow_state_expired'].includes(errorCode(error))?'browser':'link';
}
export function recoveryFailure(error:unknown){
 const code=errorCode(error);
 if(['over_email_send_rate_limit','over_request_rate_limit'].includes(code))return 'Email requests are temporarily limited. Wait before requesting another link, and use only the newest email.';
 if(code==='email_address_not_authorized')return 'Password-reset email is not available for this address with the current email setup. Contact the BuyAm team for help.';
 return 'Unable to send a recovery email. Please try again later.';
}
