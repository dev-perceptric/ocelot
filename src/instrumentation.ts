// Runs once when a copy of the app starts. An update starts with nothing remembered, and the home page's counts take
// about 15 seconds to work out again, so the website asks for its own home page first: visitors don't have to wait.
// Only the website (CRON_DISABLED=1): the hourly copy and the jobs API have no home page visitors.
export function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.CRON_DISABLED !== "1" || process.env.API_ONLY === "1") return;
  setTimeout(() => {
    fetch(`http://127.0.0.1:${process.env.PORT ?? 3000}/`, { signal: AbortSignal.timeout(60_000) }).then((r) => r.text()).catch((e) => console.error("warming the home page", e));
  }, 1000);
}
