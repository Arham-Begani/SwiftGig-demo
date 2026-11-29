// POST /api/otp/start  { email, purpose: "signup" | "login", name?, lang? }
import { clientIp, endpoint } from "../_lib/http.js";
import { start } from "../_lib/otp.js";

export default endpoint((body, req) => start(body, { ip: clientIp(req) }));
