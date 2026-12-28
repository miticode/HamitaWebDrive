/**
 * ẢNH TỰ ĐI QUA VERCEL KHI CLOUDFLARE HẾT LƯỢT — anh chốt 28/12/2026.
 *
 * Mọi ảnh xem đi qua Worker (`duongDanAnh()`, nguyên tắc 57). Gói miễn phí hết
 * 100.000 lượt/ngày thì Cloudflare chặn hết, khách thấy ô trống tới 7 giờ sáng.
 * Đoạn script dưới chèn vào <head> của MỌI trang, chạy trước khi trình duyệt
 * dựng ảnh, nên bắt được cả ảnh trong HTML dựng sẵn (trang chủ, trang dịch vụ)
 * lẫn ảnh React vẽ thêm sau.
 *
 *   1. Tấm nào từ Worker hỏng -> đổi ngay sang `/api/img` (Vercel) cho tấm đó.
 *      Đổi từng tấm thì luôn đúng, dù lý do hỏng là gì.
 *   2. Hỏi máy chủ `/api/anh-worker` có đúng là HẾT LƯỢT không (mã 1027). Đúng
 *      thì nhớ trong localStorage tới mốc cấp lại, và từ đó đổi sẵn mọi ảnh
 *      trước khi tải — khỏi tấm nào cũng phải gõ cửa Cloudflare rồi bị đuổi.
 *   3. Qua mốc (0 giờ UTC = 7 giờ sáng) thì nhớ hết hạn, ảnh tự về Cloudflare.
 *      Anh dặn: sang ngày mới phải dùng lại gói miễn phí ngay. Ba chốt để
 *      KHÔNG dùng Vercel quá mốc (rà lại 28/12, vì đây là chuyện tiền):
 *      - Hạn tính bằng KHOẢNG `con` máy chủ báo, cộng vào đồng hồ máy khách —
 *        không so mốc tuyệt đối, nên điện thoại để sai giờ cũng không lệch.
 *        Đồng hồ bị vặn lùi (bây giờ < lúc ghi) hoặc hạn dài quá 24 giờ thì
 *        coi như hết hạn.
 *      - Trang mở sẵn qua mốc: hẹn giờ đúng lúc hết hạn, trả mọi tấm CHƯA
 *        tải xong (ảnh lười ở dưới chưa cuộn tới) về lại Cloudflare.
 *      - Tấm đổi đường mang dấu `data-qv` để chỉ trả đúng những tấm đã đổi.
 *      - Tab nằm nền / máy ngủ thì trình duyệt hoãn hẹn giờ — nên mỗi lần tab
 *        hiện lại cũng kiểm hạn một lượt.
 *
 * Không đụng `duongDanAnh()`: nó chạy cả ở máy chủ, đổi kết quả theo trình
 * duyệt là HTML máy chủ và React ở máy khách lệch nhau lúc hydrate.
 *
 * Ảnh tải trước bằng `new Image()` không nằm trong trang nên không đổi được —
 * hỏng thì thôi, tới lúc nó hiện ra thật thì tấm trong trang tự đổi đường.
 */
export function scriptLuiAnh(nen: string | undefined): string | null {
  const goc = nen?.trim().replace(/\/+$/, "");
  if (!goc) return null;
  const tienTo = JSON.stringify(`${goc}/i/`);
  return `(function(){
var P=${tienTo},V="/api/img/",K="hamita-anh-qua-vercel",NGAY=864e5,hoi=0,ob=null,hen=0;
function han(){try{var v=JSON.parse(localStorage.getItem(K)||"null"),b=Date.now();
if(!v||b<v.luc||v.den-v.luc>NGAY||b>=v.den)return 0;return v.den}catch(e){return 0}}
function sua(im){var a=im.getAttribute("src"),b=im.getAttribute("srcset"),d=0;
if(b&&b.indexOf(P)>=0){im.setAttribute("srcset",b.split(P).join(V));d=1}
if(a&&a.indexOf(P)===0){im.setAttribute("src",V+a.slice(P.length));d=1}
if(d)im.setAttribute("data-qv","1");}
function traLai(){if(ob){ob.disconnect();ob=null}hen=0;
var co=document.querySelectorAll("img[data-qv]");for(var i=0;i<co.length;i++){var im=co[i];
if(im.complete&&im.naturalWidth>0)continue;im.removeAttribute("data-qv");
var a=im.getAttribute("src"),b=im.getAttribute("srcset");
if(b)im.setAttribute("srcset",b.split(V).join(P));
if(a&&a.indexOf(V)===0)im.setAttribute("src",P+a.slice(V.length));}}
function theoDoi(den){if(!hen)hen=setTimeout(traLai,Math.max(0,den-Date.now()));if(ob)return;
ob=new MutationObserver(function(ds){if(!han()){traLai();return}
for(var i=0;i<ds.length;i++){var d=ds[i];
if(d.type==="attributes"){if(d.target.tagName==="IMG")sua(d.target);continue}
for(var j=0;j<d.addedNodes.length;j++){var n=d.addedNodes[j];if(n.nodeType!==1)continue;
if(n.tagName==="IMG")sua(n);else if(n.querySelectorAll){var c=n.querySelectorAll("img");for(var k=0;k<c.length;k++)sua(c[k])}}}});
ob.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:["src","srcset"]});
var co=document.images;for(var m=0;m<co.length;m++)sua(co[m]);}
function hoiMayChu(){if(hoi)return;hoi=1;
fetch("/api/anh-worker",{cache:"no-store"}).then(function(r){return r.json()}).then(function(j){
if(!j||!j.het||!(j.con>0))return;var b=Date.now(),den=b+Math.min(j.con,NGAY);
try{localStorage.setItem(K,JSON.stringify({luc:b,den:den}))}catch(e){}theoDoi(den);
}).catch(function(){});}
document.addEventListener("error",function(e){var t=e.target;if(!t||t.tagName!=="IMG")return;
var u=t.currentSrc||t.getAttribute("src")||"";if(u.indexOf(P)!==0)return;sua(t);hoiMayChu();},true);
document.addEventListener("visibilitychange",function(){if(hen&&!han())traLai()});
var h=han();if(h)theoDoi(h);
})();`;
}
