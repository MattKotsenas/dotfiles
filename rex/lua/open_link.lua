local function unescape_html(s)
  return (s
    :gsub("&lt;", "<")
    :gsub("&gt;", ">")
    :gsub("&quot;", '"')
    :gsub("&#39;", "'")
    :gsub("&#x27;", "'")
    :gsub("&amp;", "&"))
end

local function trim_url(u)
  while true do
    local last = u:sub(-1)
    if last == "." or last == "," or last == ";" or last == ":" or last == "!" or last == "?" then
      u = u:sub(1, -2)
    elseif last == ")" then
      local _, opens = u:gsub("%(", "")
      local _, closes = u:gsub("%)", "")
      if closes > opens then u = u:sub(1, -2) else break end
    elseif last == "]" then
      local _, opens = u:gsub("%[", "")
      local _, closes = u:gsub("%]", "")
      if closes > opens then u = u:sub(1, -2) else break end
    else
      break
    end
  end
  return u
end

local function extract_links(html)
  local found = {}
  local pos = 1
  local len = #html
  while pos <= len do
    local a_start, a_end, href, inner = html:find('<a%s+href="([^"]+)">(.-)</a>', pos)
    if a_start then
      local chunk = html:sub(pos, a_start - 1)
      local text = unescape_html((chunk:gsub("<[^>]+>", "")))
      local cpos = 1
      while true do
        local u_start, u_end = text:find([=[https?://[^%s<>"'`]+]=], cpos)
        if not u_start then break end
        local url = trim_url(text:sub(u_start, u_end))
        if #url > 8 then
          table.insert(found, { url = url, label = "" })
        end
        cpos = u_end + 1
      end
      local url = unescape_html(href)
      local label = unescape_html((inner:gsub("<[^>]+>", ""))):gsub("^%s+", ""):gsub("%s+$", "")
      if url:match("^https?://") or url:match("^mailto:") then
        table.insert(found, { url = url, label = label })
      end
      pos = a_end + 1
    else
      local chunk = html:sub(pos)
      local text = unescape_html((chunk:gsub("<[^>]+>", "")))
      local cpos = 1
      while true do
        local u_start, u_end = text:find([=[https?://[^%s<>"'`]+]=], cpos)
        if not u_start then break end
        local url = trim_url(text:sub(u_start, u_end))
        if #url > 8 then
          table.insert(found, { url = url, label = "" })
        end
        cpos = u_end + 1
      end
      break
    end
  end

  local seen = {}
  local ordered = {}
  for i = #found, 1, -1 do
    local item = found[i]
    if not seen[item.url] then
      seen[item.url] = #ordered + 1
      table.insert(ordered, item)
    elseif ordered[seen[item.url]].label == "" and item.label ~= "" then
      ordered[seen[item.url]].label = item.label
    end
  end
  return ordered
end

rex.action({
  name = "open_link",
  title = "Open Link…",
  run = function(ctx)
    local session_id = (ctx and ctx.session_id) or rex.session_id
    if not session_id then return end
    local block_id = (ctx and ctx.block_id) or rex.block_id
    if not block_id then
      local view = rex.call("session.view", { session_id = session_id })
      if view and view.windows then
        for _, w in ipairs(view.windows) do
          if w.window_id == view.active_window_id then
            block_id = w.focused_block_id
            break
          end
        end
      end
    end
    if not block_id then return end

    local res = rex.call("com.superlogical.terminal.format", {
      session_id = session_id,
      block_id = block_id,
      args = {
        format = "html",
        area = { from = { tag = "active", x = 0, y = 0 } },
        trim = true,
        unwrap = true,
      },
    })
    local links = extract_links((res and res.content) or "")
    if #links == 0 then return end

    local items = {}
    for _, link in ipairs(links) do
      if link.label ~= "" and link.label ~= link.url then
        table.insert(items, { id = link.url, title = link.label, subtitle = link.url })
      else
        table.insert(items, { id = link.url, title = link.url })
      end
    end

    local picked = rex.ui.pick({
      title = "Open Link",
      items = items,
    })
    local url = type(picked) == "table" and picked.id or picked
    if type(url) == "string" and url ~= "" then
      rex.client.queue("client.url.open", { url = url })
    end
  end,
})
