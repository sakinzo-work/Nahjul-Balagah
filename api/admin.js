import {adminApi} from '../server/admin-api.js';
export default {fetch(request){return adminApi(request,process.env)}};
