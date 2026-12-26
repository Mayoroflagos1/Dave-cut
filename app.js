// OSM
// Runs after js/data.js has tried to load settings, prices, styles and taken times.
(window.DC_READY||Promise.resolve()).then(function(){
(function(){
  var SERVICES=[["Cutting","₦2,500",2500],["Beard and dye","₦5,000",5000],["Tint","₦7,000",7000],["Shape and dye","₦3,000",3000],["Group or event","Up to ₦50,000",50000]];
  var HOME=/./;
  var D=window.DC_DATA||{},WA=(D.settings&&D.settings.whatsapp)||"2349138495862",TAKEN={};
  (D.taken||[]).forEach(function(r){TAKEN[r.slot_date+"|"+(r.slot_hour==null?"*":r.slot_hour)]=1});
  function ymd(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
  function naira(n){return "\u20a6"+Number(n).toLocaleString("en-NG")}
  if(D.services&&D.services.length)SERVICES=D.services.map(function(x){return[x.name,(x.price_prefix?x.price_prefix+" ":"")+naira(x.price_ngn),x.price_ngn]});
  var STYLE_INFO=[["Blonde tint low cut", "Short low cut with a bleached blonde tint. Bold and clean."], ["Red tint with line design", "Curly top coloured red, faded sides and a razor line design."], ["Waves with taper", "Brushed waves on top with a clean taper and sharp temple."], ["Curly top shape-up fade", "Textured curls on top, faded sides and a crisp shape-up."], ["Fade with beard shape-up", "Afro on top with a high fade, plus the beard shaped to match."], ["Low cut with sharp line-up", "Even low cut with a straight, clean hairline. Beard optional."], ["Bald and full beard", "Smooth bald head with a full beard kept neat and defined."], ["Not sure, advise me", "Tell David your face shape and routine and he\u2019ll suggest a fit."]];
  if(D.styles&&D.styles.length)STYLE_INFO=D.styles.map(function(x){return[x.name,x.description]}).concat([["Not sure, advise me","Tell David your face shape and routine and he\u2019ll suggest a fit."]]);
  var STYLES=STYLE_INFO.map(function(s){return s[0]});
  // open, close hours (24h) by weekday, 0 = Sunday; null = closed
  var HOURS={0:[7,12],1:[7,12],2:[7,12],3:[7,12],4:[7,12],5:[7,12],6:[7,12]};
  if(D.settings&&D.settings.hours){var hh=D.settings.hours;HOURS={};for(var di=0;di<7;di++)HOURS[di]=(hh.days||[]).indexOf(di)>=0?[hh.open,hh.close]:null}
  var NAMES=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  var state={service:null,style:null,day:null,time:null};
  var $=function(id){return document.getElementById(id)};

  function fmt(h){var s=h>=12?"pm":"am",x=h%12||12;return x+":00 "+s}
  function fmtDay(d){return d.toLocaleDateString("en-NG",{weekday:"short",month:"short",day:"numeric"})}

  function renderHours(){
    var order=[1,2,3,4,5,6,0],t=new Date().getDay(),h="";
    order.forEach(function(i){
      var r=HOURS[i];
      h+='<tr'+(i===t?' class="today"':'')+'><td>'+NAMES[i]+'</td><td>'+(r?fmt(r[0])+" – "+fmt(r[1]):"Closed")+'</td></tr>';
    });
    $("hours").innerHTML=h;
  }

  function renderStatus(){
    var n=new Date(),r=HOURS[n.getDay()],hr=n.getHours()+n.getMinutes()/60,open=r&&hr>=r[0]&&hr<r[1];
    $("dot").className="dot"+(open?" open":"");
    $("statusText").textContent=open?"Open now until "+fmt(r[1]):"Closed right now";
  }

  function pill(container,items,key,onPick){
    container.innerHTML="";
    items.forEach(function(it){
      var b=document.createElement("button");
      b.type="button";b.innerHTML=it.html;
      b.setAttribute("aria-pressed",state[key]===it.value?"true":"false");
      if(it.disabled)b.disabled=true;
      b.addEventListener("click",function(){state[key]=it.value;onPick()});
      container.appendChild(b);
    });
  }

  function days(){
    var out=[],d=new Date();
    for(var i=0;out.length<6&&i<14;i++){
      var x=new Date(d.getFullYear(),d.getMonth(),d.getDate()+i);
      if(HOURS[x.getDay()])out.push(x);
    }
    return out;
  }

  // Predictable "taken" slots so the demo feels real; replace with real bookings later
  function isTaken(d,h){var k=ymd(d);return !!(TAKEN[k+"|*"]||TAKEN[k+"|"+h])}
  function isPast(d,h){
    var n=new Date();
    return d.toDateString()===n.toDateString()&&h<=n.getHours();
  }

  function render(){
    var dl=days();
    if(!state.day)state.day=dl[0].toDateString();
    pill($("services"),SERVICES.map(function(s){return{value:s[0],html:s[0]+"<small>"+s[1]+"</small>"}}),"service",render);
    pill($("styles"),STYLES.map(function(s){return{value:s,html:s}}),"style",render);
    pill($("days"),dl.map(function(d){return{value:d.toDateString(),html:fmtDay(d)}}),"day",function(){state.time=null;render()});
    var cur=dl.filter(function(d){return d.toDateString()===state.day})[0]||dl[0],r=HOURS[cur.getDay()],ts=[];
    for(var h=r[0];h<r[1];h++)ts.push({value:h,html:fmt(h),disabled:isTaken(cur,h)||isPast(cur,h)});
    pill($("times"),ts,"time",render);
  }

  function submitBooking(d,name,note,done){
    var sb=window.DC_SB;
    if(!sb){done();return}
    var m=$("msg"),btn=$("go"),key=ymd(d)+"|"+state.time;
    btn.disabled=true;m.className="msg";m.textContent="Saving your booking…";
    sb.from("bookings").insert({client_name:name,client_phone:$("phone").value.trim(),service:state.service,style:state.style,booking_date:ymd(d),slot_hour:state.time,address:$("address").value.trim(),notes:note||null,first_booking:$("first").checked}).then(function(r){
      btn.disabled=false;
      if(r.error){
        m.className="msg err";
        if(r.error.code==="23505"){TAKEN[key]=1;state.time=null;render();m.textContent="That time was just taken. Please pick another time."}
        else m.textContent="We couldn’t save your booking. Please try again or message David on WhatsApp.";
        return;
      }
      TAKEN[key]=1;m.textContent="";done();
    });
  }
  $("go").addEventListener("click",function(){
    var name=$("name").value.trim(),m=$("msg");
    m.className="msg err";
    if(!state.service){m.textContent="Choose a service.";return}
    if(!state.style){m.textContent="Choose a hairstyle.";return}
    if(state.time===null){m.textContent="Choose a time.";return}
    if(!name){m.textContent="Add your name so we know who to expect.";return}
    if($("phone").value.trim().length<7){m.textContent="Add your phone number.";return}
    if(!$("address").value.trim()){m.textContent="Add your address so David can find you.";return}
    var d=new Date(state.day);
    $("summary").textContent=name+", here’s your request: "+state.service.toLowerCase()+" ("+state.style+") on "+fmtDay(d)+" at "+fmt(state.time)+"."+" Send it to David below. He will confirm your address and the transport payment, which is paid before he comes.";
    var note=$("note").value.trim();
    var text="Hello David, I’d like to book a home visit.\nName: "+name+"\nPhone: "+$("phone").value.trim()+"\nAddress: "+$("address").value.trim()+"\nService: "+state.service+"\nStyle: "+state.style+"\nDay: "+fmtDay(d)+"\nTime: "+fmt(state.time)+(note?"\nNotes: "+note:"")+($("first").checked?"\nFirst booking: yes, please apply the first-booking offer.":"")+"\nPlease confirm my address and the transport payment.";
    $("wa").href="https://wa.me/"+WA+"?text="+encodeURIComponent(text);
    submitBooking(d,name,note,function(){$("form").hidden=true;$("done").hidden=false});
  });
  $("again").addEventListener("click",function(){
    state={service:null,style:null,day:null,time:null};$("name").value="";$("note").value="";$("first").checked=false;$("phone").value="";$("address").value="";$("msg").textContent="";
    $("done").hidden=true;$("form").hidden=false;render();
  });

  var root=document.documentElement,tb=$("theme");
  function isDark(){var t=root.getAttribute("data-theme");return t?t==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches}
  function themeLabel(){tb.textContent=isDark()?"Light mode":"Dark mode"}
  try{var saved=localStorage.getItem("dc-theme");if(saved)root.setAttribute("data-theme",saved)}catch(e){}
  tb.addEventListener("click",function(){
    var n=isDark()?"light":"dark";root.setAttribute("data-theme",n);
    try{localStorage.setItem("dc-theme",n)}catch(e){}
    themeLabel();
  });
  themeLabel();

  renderHours();renderStatus();render();

  function noStyle(n){return n!=="Not sure, advise me"}
  function showResult(name,why){
    var info=STYLE_INFO.filter(function(x){return x[0]===name})[0];
    if(!info)return;
    state.rec=name;
    $("res").hidden=false;
    $("rpic").innerHTML=pic(name);
    $("rname").textContent=name;
    $("rwhy").textContent=why||info[1];
    $("rbook").setAttribute("data-style",name);
    pill($("ralts"),STYLES.filter(noStyle).map(function(n){return{value:n,html:n}}),"rec",function(){showResult(state.rec,"")});
  }
  function renderQuiz(){
    function o(a){return a.map(function(v){return{value:v,html:v}})}
    pill($("qFace"),o(["Oval","Round","Square","Long"]),"qface",renderQuiz);
    pill($("qBeard"),o(["Yes","No"]),"qbeard",renderQuiz);
    pill($("qLook"),o(["Neat and easy","Bold colour","Very clean, bald"]),"qlook",renderQuiz);
  }
  $("quizGo").addEventListener("click",function(){
    var m=$("qMsg");
    if(!state.qface||!state.qbeard||!state.qlook){m.className="msg err";m.textContent="Answer all three questions.";return}
    m.className="msg";m.textContent="";
    var f=state.qface,beard=state.qbeard==="Yes",look=state.qlook,best,why;
    if(look==="Bold colour"){best="Red tint with line design";why="You want colour, and this one makes a statement. Blonde tint low cut is the softer option."}
    else if(look==="Very clean, bald"){
      if(beard){best="Bald and full beard";why="A smooth head with a neat, full beard is a sharp, clean look."}
      else{best="Low cut with sharp line-up";why="The closest clean look without a beard: very short, with a crisp hairline."}
    }
    else if(f==="Round"){best="Curly top shape-up fade";why="Height on top with faded sides makes a round face look longer and sharper."}
    else if(f==="Square"){best="Waves with taper";why="Soft waves on top balance a strong jaw."}
    else if(f==="Long"){best="Low cut with sharp line-up";why="Keeping the top low and the sides tidy stops a long face looking longer."}
    else if(beard){best="Fade with beard shape-up";why="An oval face suits most cuts, and a faded sides and shaped beard look ties it together."}
    else{best="Low cut with sharp line-up";why="An oval face suits most cuts, so we picked a clean, easy one."}
    showResult(best,why);
    $("res").scrollIntoView({behavior:"smooth",block:"nearest"});
  });
  function hijri(d){var o={};new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn",{day:"numeric",month:"numeric",year:"numeric"}).formatToParts(d).forEach(function(x){o[x.type]=+x.value});return o}
  function easter(y){var a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),n=h+l-7*m+114;return new Date(y,Math.floor(n/31)-1,(n%31)+1)}
  function festive(now){
    var y=now.getFullYear(),m=now.getMonth()+1,d=now.getDate(),t=new Date(y,m-1,d);
    function diff(x){return Math.round((x-t)/864e5)}
    try{
      for(var j=-1;j<=6;j++){
        var h=hijri(new Date(t.getTime()+j*864e5));
        if(h.month===10&&h.day===1)return "🌙 Sallah is near. Book your Eid al-Fitr cut early, slots fill fast.";
        if(h.month===12&&h.day===10)return "🌙 Eid al-Adha is near. Book your Sallah cut early, slots fill fast.";
      }
    }catch(e){}
    var de=diff(easter(y));
    if(de>=-1&&de<=7)return "✝️ Easter weekend is coming. Book your cut early.";
    var fd=new Date(y,5,1);fd.setDate(1+((7-fd.getDay())%7)+14);
    var df=diff(fd);
    if(df>=0&&df<=7)return "Father’s Day is coming. Treat dad to a fresh cut at home.";
    if(m===12&&d<=25)return "🎄 Christmas is coming. Book your festive cut early, slots fill fast.";
    if((m===12&&d>=26)||(m===1&&d<=5))return "🎆 Start the new year sharp. Book your New Year cut now.";
    if(m===2&&d>=7&&d<=14)return "Valentine’s Day is on 14 February. Look sharp, book your cut now.";
    if(m===9&&d<=15)return "Back to school. Book fresh cuts for the whole family.";
    if((m===9&&d>=24)||(m===10&&d===1))return "🇳🇬 Independence Day is on 1 October. Book your cut now.";
    return null;
  }
  var fm=null;
  try{fm=festive(new Date())}catch(e){}
  if(fm){
    var closed=false;
    try{closed=sessionStorage.getItem("dc-banner")===fm}catch(e){}
    if(!closed){$("bannerText").textContent=fm;$("banner").hidden=false}
  }
  $("bannerX").addEventListener("click",function(){
    $("banner").hidden=true;
    try{sessionStorage.setItem("dc-banner",fm||"")}catch(e){}
  });

  var qrDone=false;
  function makeQR(){
    if(qrDone||!window.QRCode)return;
    qrDone=true;
    new QRCode($("qrBox"),{text:location.href.split("#")[0],width:132,height:132,colorDark:"#0F1626",colorLight:"#FFFFFF",correctLevel:QRCode.CorrectLevel.M});
  }
  function renderMenus(){
    if(!(D.services&&D.services.length))return;
    document.querySelectorAll("#prices .menu,#home-sec .menu").forEach(function(ul){
      ul.innerHTML="";
      D.services.forEach(function(x){
        var li=document.createElement("li"),b=document.createElement("b"),sp=document.createElement("span"),em=document.createElement("em");
        b.textContent=x.name;sp.textContent=x.description;em.textContent=(x.price_prefix?x.price_prefix+" ":"")+naira(x.price_ngn);
        li.append(b,sp,em);ul.appendChild(li);
      });
    });
  }
  function applyTokens(){
    var S=D.settings;if(!S)return;
    var pct=S.first_booking_percent,ch=S.cancel_hours,ph=S.phone_display,tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),n,list=[];
    while((n=tw.nextNode()))if(n.parentNode&&!/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName))list.push(n);
    list.forEach(function(t){
      var v=t.nodeValue;
      if(pct!=null)v=v.replace(/\b10%/g,pct+"%");
      if(ch!=null)v=v.replace(/\b12 hours\b/g,ch+(Number(ch)===1?" hour":" hours"));
      if(ph)v=v.replace(/\+234 913 849 5862/g,ph);
      if(v!==t.nodeValue)t.nodeValue=v;
    });
    document.querySelectorAll('a[href*="2349138495862"]').forEach(function(a){a.setAttribute("href",a.getAttribute("href").replace(/2349138495862/g,WA))});
  }
  var VIEWS={home:"Home",admin:"Admin",faq:"Questions",find:"Find my style",book:"Book",prices:"Prices",styles:"Hairstyles","home-service":"Home service",visit:"Hours and location"};
  var PHOTOS={"Blonde tint low cut": "images/styles/1.jpg", "Red tint with line design": "images/styles/2.jpg", "Waves with taper": "images/styles/3.jpg", "Curly top shape-up fade": "images/styles/4.jpg", "Fade with beard shape-up": "images/styles/5.jpg", "Low cut with sharp line-up": "images/styles/6.jpg", "Bald and full beard": "images/styles/7.jpg"};
  if(D.styles&&D.styles.length){D.styles.forEach(function(x){if(x.photo_path)PHOTOS[x.name]=window.DC_CONFIG.supabaseUrl+"/storage/v1/object/public/style-photos/"+x.photo_path})}
  function pic(n){return PHOTOS[n]?'<img src="'+PHOTOS[n]+'" alt="'+n+' hairstyle example" loading="lazy">':head(n)}
  function head(n){
    var low='<path d="M34 58C32 34 48 28 60 28C72 28 88 34 86 58C82 46 74 40 60 40C46 40 38 46 34 58Z"/>';
    var map={
      "Low cut":["",low],
      "Taper fade":["",'<path d="M35 54C33 26 50 20 60 20C70 20 87 26 85 54C80 42 72 37 60 37C48 37 40 42 35 54Z"/><rect x="34" y="52" width="4" height="15" rx="2" opacity=".35"/><rect x="82" y="52" width="4" height="15" rx="2" opacity=".35"/>'],
      "Skin fade":["",'<path d="M38 47V33Q38 22 50 22H70Q82 22 82 33V47C78 40 70 37 60 37C50 37 42 40 38 47Z"/><rect x="34" y="50" width="4" height="14" rx="2" opacity=".18"/><rect x="82" y="50" width="4" height="14" rx="2" opacity=".18"/>'],
      "Afro shape-up":['<circle cx="60" cy="42" r="35"/>','<path d="M35 54C38 40 82 40 85 54C78 45 42 45 35 54Z"/>'],
      "Waves":["",low+'<g fill="none" stroke="#5B5675" stroke-width="1.6"><path d="M42 36Q48 32 54 36T66 36T78 36"/><path d="M38 42Q45 38 52 42T66 42T82 42"/></g>'],
      "Line-up only":["",'<path d="M36 50L38 35Q60 24 82 35L84 50L78 43L66 39H54L42 43Z"/>'],
      "Beard only, no haircut":["",low+'<path d="M35 62C36 88 52 97 60 97C68 97 84 88 85 62C80 75 72 77 60 77C48 77 40 75 35 62Z"/>'],
      "Not sure, advise me":["",low]
    };
    var m=map[n]||map["Low cut"];
    return '<svg viewBox="0 0 120 120" role="img" aria-label="'+n+' illustration"><path d="M10 120C12 98 40 92 60 92C80 92 108 98 110 120Z" fill="#2740FF"/><rect x="50" y="76" width="20" height="22" fill="#6F442C"/><g fill="#15131A">'+m[0]+'</g><ellipse cx="33" cy="62" rx="4" ry="7" fill="#7A4D33"/><ellipse cx="87" cy="62" rx="4" ry="7" fill="#7A4D33"/><ellipse cx="60" cy="60" rx="26" ry="31" fill="#8B5A3C"/><g fill="#15131A">'+m[1]+'</g>'+(n==="Not sure, advise me"?'<text x="60" y="72" text-anchor="middle" font-size="30" font-weight="800" fill="#fff" font-family="sans-serif">?</text>':'')+'</svg>';
  }
  var strip=document.createElement("section");
  strip.className="strip";
  strip.innerHTML='<h2 class="s">Popular styles</h2><div class="minis"></div><div class="row"><a class="btn alt" href="#styles">See all styles</a></div>';
  ["Red tint with line design","Waves with taper","Blonde tint low cut","Low cut with sharp line-up"].forEach(function(n){
    var a=document.createElement("a");a.className="mini";a.href="#styles";
    a.innerHTML='<div class="pic">'+pic(n)+'</div><b></b>';
    a.querySelector("b").textContent=n;
    strip.querySelector(".minis").appendChild(a);
  });
  var homeView=document.querySelector('[data-view="home"]');
  homeView.appendChild(strip);
  var why=document.createElement("section");
  why.className="strip";
  why.innerHTML='<h2 class="s">Why book David</h2><div class="cards"></div>';
  [["He comes to you","Home barbing anywhere in Lagos, from Ayobo. No queue and no travel for you."],["Early, every day","Book from 7:00 am to 12:00 pm, Sunday included."],["Clear prices","Every price is in naira on this site. David confirms the transport payment before he comes."],["Your style agreed first","Pick from the photos, answer three questions, or send David your photo on WhatsApp."],["Fair cancellation","Change your time at least 12 hours before and your transport payment moves to your next booking."]].forEach(function(x){
    var c=document.createElement("div");c.className="card";
    c.innerHTML="<b></b><p></p>";
    c.children[0].textContent=x[0];c.children[1].textContent=x[1];
    why.querySelector(".cards").appendChild(c);
  });
  homeView.appendChild(why);
  var cards=$("styleCards");
  STYLE_INFO.forEach(function(s){
    var c=document.createElement("div");c.className="card";
    c.innerHTML="<div class=\"pic\"></div><b></b><p></p><a href=\"#book\">Choose this style</a>";
    c.children[0].innerHTML=pic(s[0]);c.children[1].textContent=s[0];c.children[2].textContent=s[1];
    c.children[3].setAttribute("data-style",s[0]);
    cards.appendChild(c);
  });
  document.addEventListener("click",function(e){
    var a=e.target.closest&&e.target.closest("[data-style],[data-service]");
    if(!a)return;
    if(a.getAttribute("data-style"))state.style=a.getAttribute("data-style");
    if(a.getAttribute("data-service"))state.service=a.getAttribute("data-service");
  });
  function route(){
    var h=location.hash.slice(1);
    if(!VIEWS.hasOwnProperty(h))h="home";
    document.querySelectorAll(".view").forEach(function(v){v.classList.toggle("on",v.getAttribute("data-view")===h)});
    document.querySelectorAll("nav a").forEach(function(a){a.classList.toggle("on",a.getAttribute("href")==="#"+h)});
    document.title="David’s Cut | "+VIEWS[h];
    if(h==="book")render();
    if(h==="find")renderQuiz();
    if(h==="visit")makeQR();
    if(h==="admin"&&!window.DC_ADMIN_LOADED){window.DC_ADMIN_LOADED=true;var sc=document.createElement("script");sc.src="admin/admin.js";document.body.appendChild(sc)}
    $("backbar").hidden=(h==="home");
    window.scrollTo(0,0);
  }
  var moved=0,goingBack=false;
  window.addEventListener("hashchange",function(){
    if(goingBack){moved=Math.max(0,moved-1);goingBack=false}else moved++;
    route();
  });
  $("back").addEventListener("click",function(){
    if(moved>0){goingBack=true;history.back()}else{location.hash="home"}
  });
  renderMenus();
  applyTokens();
  route();
})();
});
