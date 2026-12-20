import {studyApi} from '../server/study-api.js';

// Reuse the verified Firebase/Atlas API in Vercel's Node.js runtime.
export default {
 fetch(request){return studyApi(request,process.env)}
};
