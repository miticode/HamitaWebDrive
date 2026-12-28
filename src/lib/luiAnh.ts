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
 *      Anh dặn: sang ngày mới phải dùng lại gói miễn phí ngay.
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
var P=${tienTo},K="hamita-anh-qua-vercel",hoi=0,ob=null;
function dang(){try{return +localStorage.getItem(K)>Date.now()}catch(e){return false}}
function doi(s){return s.split(P).join("/api/img/")}
function sua(im){var a=im.getAttribute("src"),b=im.getAttribute("srcset");
if(b&&b.indexOf(P)>=0)im.setAttribute("srcset",doi(b));
if(a&&a.indexOf(P)===0)im.setAttribute("src",doi(a));}
function theoDoi(){if(ob)return;
ob=new MutationObserver(function(ds){if(!dang()){ob.disconnect();ob=null;return}
for(var i=0;i<ds.length;i++){var d=ds[i];
if(d.type==="attributes"){if(d.target.tagName==="IMG")sua(d.target);continue}
for(var j=0;j<d.addedNodes.length;j++){var n=d.addedNodes[j];if(n.nodeType!==1)continue;
if(n.tagName==="IMG")sua(n);else if(n.querySelectorAll){var ds2=n.querySelectorAll("img");for(var k=0;k<ds2.length;k++)sua(ds2[k])}}}});
ob.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:["src","srcset"]});
var co=document.images;for(var m=0;m<co.length;m++)sua(co[m]);}
function hoiMayChu(){if(hoi)return;hoi=1;
fetch("/api/anh-worker").then(function(r){return r.json()}).then(function(j){
if(j&&j.het&&j.den>Date.now()){try{localStorage.setItem(K,String(j.den))}catch(e){}theoDoi()}
}).catch(function(){});}
document.addEventListener("error",function(e){var t=e.target;if(!t||t.tagName!=="IMG")return;
var u=t.currentSrc||t.getAttribute("src")||"";if(u.indexOf(P)!==0)return;sua(t);hoiMayChu();},true);
if(dang())theoDoi();
})();`;
}
