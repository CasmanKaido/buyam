import test from 'node:test';
import assert from 'node:assert/strict';
import {callbackFailure,recoveryFailure} from '../lib/auth-feedback.ts';
test('browser verifier failures are distinguished from invalid links without exposing provider details',()=>{
 for(const code of ['bad_code_verifier','pkce_code_verifier_not_found','flow_state_not_found','flow_state_expired'])assert.equal(callbackFailure({code,message:'private verifier details'}),'browser');
 for(const error of [null,undefined,new Error('private token'),{code:'otp_expired'},{code:'<script>private</script>'},{code:7}])assert.equal(callbackFailure(error),'link');
});
test('recovery distinguishes rate limits and sender restrictions without exposing account existence or provider messages',()=>{
 assert.match(recoveryFailure({code:'over_email_send_rate_limit'}),/temporarily limited/);
 assert.match(recoveryFailure({code:'over_request_rate_limit'}),/temporarily limited/);
 assert.match(recoveryFailure({code:'email_address_not_authorized'}),/current email setup/);
 const generic=recoveryFailure(null);
 for(const error of [{code:'user_not_found',message:'private@example.com'},{code:'unexpected_failure',message:'SECRET_PROVIDER_PAYLOAD'},new Error('TOKEN'),{code:5}])assert.equal(recoveryFailure(error),generic);
});
