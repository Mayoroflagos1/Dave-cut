// OSM
// David's Cut admin. Everything here is protected by Supabase login and Row Level Security.
// Client-supplied text is always set with textContent / append, never innerHTML.
(function () {
  var C = window.DC_CONFIG || {}, app = document.getElementById("app");
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], STATUS = ["pending", "confirmed", "done", "cancelled"];
  function el(t, a, k) {
    var e = document.createElement(t); a = a || {};
    Object.keys(a).forEach(function (x) {
      if (x === "class") e.className = a[x];
      else if (x.slice(0, 2) === "on") e.addEventListener(x.slice(2), a[x]);
      else if (x === "value") e.value = a[x];
      else if (x === "checked") e.checked = !!a[x];
      else e.setAttribute(x, a[x]);
    });
    (k || []).forEach(function (c) { if (c) e.append(c); });
    return e;
  }
  function field(l, i) { return el("label", { class: "f" }, [el("span", {}, [l]), i]); }
  function ymd(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function fmtH(h) { return (h % 12 || 12) + ":00 " + (h >= 12 ? "pm" : "am"); }
  function toast(t, err) { var m = document.getElementById("toast"); if (m) { m.textContent = t; m.className = "msg" + (err ? " err" : ""); } }
  function done(r, ok) { toast(r.error ? "Couldn’t save: " + r.error.message : (ok || "Saved."), !!r.error); return !r.error; }

  if (!(C.supabaseUrl && C.supabaseAnonKey && C.supabaseUrl.indexOf("YOUR_") < 0 && window.supabase)) {
    app.append(el("h1", {}, ["Admin not set up"]), el("p", {}, ["Fill in config.js with your Supabase URL and anon key first."]));
    return;
  }
  var sb = window.DC_SB || window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey);

  function loginView(note) {
    app.innerHTML = "";
    var email = el("input", { type: "email", autocomplete: "username" }), pw = el("input", { type: "password", autocomplete: "current-password" });
    var err = el("p", { class: "msg err" }, [note || ""]);
    function go() {
      sb.auth.signInWithPassword({ email: email.value.trim(), password: pw.value }).then(function (r) {
        if (r.error) { err.textContent = "Wrong email or password."; return; }
        start();
      });
    }
    pw.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
    app.append(el("h1", {}, ["Admin login"]), field("Email", email), field("Password", pw), el("p"), el("button", { class: "btn", onclick: go }, ["Log in"]), err);
  }

  function start() {
    sb.auth.getSession().then(function (r) {
      if (!r.data.session) return loginView();
      sb.from("admins").select("user_id").maybeSingle().then(function (a) {
        if (!a.data) { sb.auth.signOut().then(function () { loginView("This account is not an admin."); }); return; }
        shell();
      });
    });
  }

  var TABS = [["Bookings", bookingsTab], ["Prices", servicesTab], ["Styles", stylesTab], ["Settings", settingsTab], ["Days off", blockedTab], ["Password", passwordTab]];
  function shell() {
    app.innerHTML = "";
    var box = el("div"), tabs = el("div", { class: "tabs" });
    function show(i) {
      Array.prototype.forEach.call(tabs.children, function (b, j) { b.className = j === i ? "on" : ""; });
      box.innerHTML = ""; toast("");
      TABS[i][1](box);
    }
    TABS.forEach(function (t, i) { tabs.append(el("button", { type: "button", onclick: function () { show(i); } }, [t[0]])); });
    app.append(el("div", { class: "bar" }, [el("b", {}, ["David’s Cut admin"]), el("button", { class: "btn alt", onclick: function () { sb.auth.signOut().then(function () { loginView(); }); } }, ["Log out"])]),
      tabs, el("p", { id: "toast", class: "msg", role: "status" }), box);
    show(0);
  }

  function bookingsTab(box) {
    var from = new Date(); from.setDate(from.getDate() - 7);
    sb.from("bookings").select("*").gte("booking_date", ymd(from)).order("booking_date").order("slot_hour").then(function (r) {
      if (r.error) { box.append(el("p", { class: "msg err" }, ["Couldn’t load bookings."])); return; }
      if (!r.data.length) box.append(el("p", {}, ["No bookings yet."]));
      r.data.forEach(function (b) {
        var st = el("select", { onchange: function () { sb.from("bookings").update({ status: st.value }).eq("id", b.id).then(done); } },
          STATUS.map(function (s) { var o = el("option", { value: s }, [s]); if (s === b.status) o.selected = true; return o; }));
        var paid = el("input", { type: "checkbox", checked: b.transport_paid, onchange: function () { sb.from("bookings").update({ transport_paid: paid.checked }).eq("id", b.id).then(done); } });
        var wa = b.client_phone.replace(/\D/g, "").replace(/^0/, "234");
        box.append(el("div", { class: "card2" }, [
          el("b", {}, [b.booking_date + " · " + fmtH(b.slot_hour) + (b.first_booking ? " · first booking" : "")]),
          el("div", {}, [b.client_name + " · " + b.service + (b.style ? " · " + b.style : "")]),
          el("div", {}, [b.address]),
          b.notes ? el("div", { class: "note" }, ["Notes: " + b.notes]) : null,
          el("div", { class: "row2" }, [el("a", { href: "tel:" + b.client_phone.replace(/[^\d+]/g, "") }, [b.client_phone]),
            el("a", { href: "https://wa.me/" + wa, target: "_blank", rel: "noopener" }, ["WhatsApp"]), st, el("label", {}, [paid, " Transport paid"])])
        ]));
      });
    });
  }

  function servicesTab(box) {
    function row(s) {
      s = s || { name: "", description: "", price_ngn: 0, price_prefix: "", sort_order: 99, active: true };
      var n = el("input", { value: s.name }), d = el("input", { value: s.description }), p = el("input", { type: "number", min: "0", value: s.price_ngn }),
        pre = el("input", { value: s.price_prefix, placeholder: "e.g. Up to" }), a = el("input", { type: "checkbox", checked: s.active });
      return el("div", { class: "card2" }, [field("Name", n), field("Description", d), field("Price (₦)", p), field("Text before price", pre), el("label", {}, [a, " Show on site"]),
        el("button", { class: "btn alt", onclick: function () {
          var o = { name: n.value.trim(), description: d.value.trim(), price_ngn: parseInt(p.value, 10) || 0, price_prefix: pre.value.trim(), active: a.checked };
          if (!o.name) return toast("Add a name.", true);
          (s.id ? sb.from("services").update(o).eq("id", s.id) : sb.from("services").insert(o)).then(function (r) { if (done(r) && !s.id) { box.innerHTML = ""; servicesTab(box); } });
        } }, [s.id ? "Save" : "Add service"])]);
    }
    sb.from("services").select("*").order("sort_order").then(function (r) {
      (r.data || []).forEach(function (s) { box.append(row(s)); });
      box.append(el("h3", {}, ["Add a service"]), row());
    });
  }

  function shrink(file, cb) {
    var fr = new FileReader();
    fr.onload = function () {
      var i = new Image();
      i.onload = function () {
        var s = Math.min(1, 900 / Math.max(i.width, i.height)), c = document.createElement("canvas");
        c.width = Math.round(i.width * s); c.height = Math.round(i.height * s);
        c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); c.toBlob(cb, "image/jpeg", 0.8);
      };
      i.onerror = function () { cb(null); }; i.src = fr.result;
    };
    fr.readAsDataURL(file);
  }

  function stylesTab(box) {
    function row(s) {
      s = s || { name: "", description: "", sort_order: 99, active: true };
      var n = el("input", { value: s.name }), d = el("input", { value: s.description }), a = el("input", { type: "checkbox", checked: s.active }), f = el("input", { type: "file", accept: "image/*" });
      var img = s.photo_path ? el("img", { class: "thumb", alt: "", src: C.supabaseUrl + "/storage/v1/object/public/style-photos/" + s.photo_path }) : null;
      function write(o) {
        (s.id ? sb.from("styles").update(o).eq("id", s.id) : sb.from("styles").insert(o)).then(function (r) { if (done(r) && !s.id) { box.innerHTML = ""; stylesTab(box); } });
      }
      return el("div", { class: "card2" }, [img, field("Style name", n), field("Description", d), field("Photo (optional)", f), el("label", {}, [a, " Show on site"]),
        el("button", { class: "btn alt", onclick: function () {
          var o = { name: n.value.trim(), description: d.value.trim(), active: a.checked };
          if (!o.name) return toast("Add a name.", true);
          if (!f.files[0]) return write(o);
          toast("Uploading photo…");
          shrink(f.files[0], function (blob) {
            if (!blob) return toast("That photo couldn’t be read.", true);
            var path = Date.now() + ".jpg";
            sb.storage.from("style-photos").upload(path, blob, { contentType: "image/jpeg" }).then(function (u) {
              if (u.error) return toast("Upload failed: " + u.error.message, true);
              o.photo_path = path; write(o);
            });
          });
        } }, [s.id ? "Save" : "Add style"])]);
    }
    sb.from("styles").select("*").order("sort_order").then(function (r) {
      (r.data || []).forEach(function (s) { box.append(row(s)); });
      box.append(el("h3", {}, ["Add a style"]), row());
    });
  }

  function settingsTab(box) {
    sb.from("settings").select("key,value").then(function (r) {
      var S = {}; (r.data || []).forEach(function (x) { S[x.key] = x.value; });
      var h = S.hours || { open: 7, close: 12, days: [0, 1, 2, 3, 4, 5, 6] };
      var wa = el("input", { value: S.whatsapp || "" }), ph = el("input", { value: S.phone_display || "" }), area = el("input", { value: S.base_area || "" }),
        pct = el("input", { type: "number", min: "0", max: "100", value: S.first_booking_percent == null ? 10 : S.first_booking_percent }),
        ch = el("input", { type: "number", min: "0", value: S.cancel_hours == null ? 12 : S.cancel_hours }),
        op = el("input", { type: "number", min: "0", max: "23", value: h.open }), cl = el("input", { type: "number", min: "1", max: "24", value: h.close });
      var days = DAYS.map(function (d, i) { return el("label", {}, [el("input", { type: "checkbox", checked: h.days.indexOf(i) >= 0 }), " " + d + "  "]); });
      box.append(el("div", { class: "card2" }, [
        field("WhatsApp number (digits only, with country code, e.g. 2349138495862)", wa), field("Phone shown on the site", ph), field("Base area", area),
        field("First-booking discount (%)", pct), field("Cancel at least this many hours before", ch),
        field("Bookings open from (hour, 24h, e.g. 7)", op), field("Bookings end at (hour, 24h, e.g. 12)", cl),
        el("div", { class: "row2" }, days),
        el("button", { class: "btn", onclick: function () {
          var chosen = []; days.forEach(function (l, i) { if (l.firstChild.checked) chosen.push(i); });
          var rows = [
            { key: "whatsapp", value: wa.value.replace(/\D/g, "") }, { key: "phone_display", value: ph.value.trim() }, { key: "base_area", value: area.value.trim() },
            { key: "first_booking_percent", value: parseInt(pct.value, 10) || 0 }, { key: "cancel_hours", value: parseInt(ch.value, 10) || 0 },
            { key: "hours", value: { open: parseInt(op.value, 10), close: parseInt(cl.value, 10), days: chosen } }
          ];
          sb.from("settings").upsert(rows).then(function (x) { done(x); });
        } }, ["Save settings"])]));
    });
  }

  function blockedTab(box) {
    var date = el("input", { type: "date" }), hour = el("select", {}, [el("option", { value: "" }, ["Whole day"])]), why = el("input", { placeholder: "Reason (optional)" });
    for (var h = 0; h < 24; h++) hour.append(el("option", { value: String(h) }, [fmtH(h)]));
    var list = el("div");
    function load() {
      list.innerHTML = "";
      sb.from("blocked_slots").select("*").gte("blocked_date", ymd(new Date())).order("blocked_date").then(function (r) {
        (r.data || []).forEach(function (b) {
          list.append(el("div", { class: "card2" }, [el("b", {}, [b.blocked_date + " · " + (b.slot_hour == null ? "Whole day" : fmtH(b.slot_hour))]), b.reason ? el("div", {}, [b.reason]) : null,
            el("button", { class: "btn alt", onclick: function () { sb.from("blocked_slots").delete().eq("id", b.id).then(function (x) { if (done(x, "Removed.")) load(); }); } }, ["Remove"])]));
        });
        if (!(r.data || []).length) list.append(el("p", {}, ["No days off set."]));
      });
    }
    box.append(el("div", { class: "card2" }, [el("b", {}, ["Block a day or time"]), field("Date", date), field("Time", hour), field("Reason", why),
      el("button", { class: "btn", onclick: function () {
        if (!date.value) return toast("Pick a date.", true);
        sb.from("blocked_slots").insert({ blocked_date: date.value, slot_hour: hour.value === "" ? null : parseInt(hour.value, 10), reason: why.value.trim() || null }).then(function (x) { if (done(x, "Blocked.")) load(); });
      } }, ["Block it"])]), el("h3", {}, ["Upcoming days off"]), list);
    load();
  }

  function passwordTab(box) {
    var a = el("input", { type: "password", autocomplete: "new-password" }), b = el("input", { type: "password", autocomplete: "new-password" });
    box.append(el("div", { class: "card2" }, [field("New password (at least 12 characters)", a), field("Repeat new password", b),
      el("button", { class: "btn", onclick: function () {
        if (a.value.length < 12) return toast("Use at least 12 characters.", true);
        if (a.value !== b.value) return toast("The two passwords don’t match.", true);
        sb.auth.updateUser({ password: a.value }).then(function (r) { if (done(r, "Password changed.")) { a.value = ""; b.value = ""; } });
      } }, ["Change password"])]));
  }

  start();
})();
