// One switch for every scheduled run (weekly digest, daily alert DMs, daily
// source scan). Set EVENTS_HELPER_SCHEDULES_ENABLED=false to pause them all while
// the bot keeps answering in Slack. Read at module load: change env + redeploy.
export const SCHEDULES_ENABLED = process.env.EVENTS_HELPER_SCHEDULES_ENABLED !== "false";
