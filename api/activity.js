import {activityApi} from '../server/activity-api.js';
export default {fetch(request){return activityApi(request,process.env)}};
