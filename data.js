// OSM
// Loads prices, styles, settings and taken time slots from Supabase.
// If config.js is not filled in, or Supabase is unreachable, the site falls back
// to the built-in defaults and the WhatsApp booking flow still works.
(function () {
  var C = window.DC_CONFIG || {};
  window.DC_DATA = null;
  window.DC_SB = null;
  var ok = C.supabaseUrl && C.supabaseAnonKey && C.supabaseUrl.indexOf("YOUR_") < 0 && window.supabase;
  if (!ok) { window.DC_READY = Promise.resolve(); return; }
  var sb = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey);
  window.DC_SB = sb;
  function ymd(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  var from = new Date(), to = new Date(from.getTime() + 21 * 864e5);
  window.DC_READY = Promise.all([
    sb.from("settings").select("key,value"),
    sb.from("services").select("*").eq("active", true).order("sort_order"),
    sb.from("styles").select("*").eq("active", true).order("sort_order"),
    sb.rpc("unavailable_slots", { from_date: ymd(from), to_date: ymd(to) })
  ]).then(function (r) {
    var d = {};
    if (!r[0].error && r[0].data && r[0].data.length) { d.settings = {}; r[0].data.forEach(function (x) { d.settings[x.key] = x.value; }); }
    if (!r[1].error && r[1].data) d.services = r[1].data;
    if (!r[2].error && r[2].data) d.styles = r[2].data;
    if (!r[3].error && r[3].data) d.taken = r[3].data;
    window.DC_DATA = d;
  }).catch(function () {});
})();
