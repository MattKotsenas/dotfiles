-- Allow Pi sessions that specify --session-dir under ~/.pi/agent/sessions
-- in addition to Rex's built-in `pi` rule (`pi --session <uuid>`).
rex.set("resume.trust.pi_session_dir", {
  command = { "pi", "--session-dir", rex.match.under("~/.pi/agent/sessions"), "--session", rex.match.uuid },
  env = { PI_CODING_AGENT_DIR = "keep" },
})

require("lua.open_link")
rex.bind("ctrl+shift+u", "open_link")
