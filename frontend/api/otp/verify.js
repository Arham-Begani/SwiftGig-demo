// POST /api/otp/verify  { email, code, purpose }  →  { token } for signInWithCustomToken
import { clientIp, endpoint } from "../_lib/http.js";
import { verify } from "../_lib/otp.js";

export default endpoint((body, req) => verify(body, { ip: clientIp(req) }));
