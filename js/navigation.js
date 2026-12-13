
export function navigation() {
  const nav = document.querySelector("nav");
  const trigger = document.querySelector(".menu-button");
  const progress = document.querySelector(".progress");
  const links = [...nav.querySelectorAll("a")];
  const sections = links.map(link=>document.getElementById(link.hash.slice(1)));
  const toggle = open => {
    nav.toggleAttribute("data-open",open);
    trigger.setAttribute("aria-expanded",String(open));
  };
  trigger.addEventListener("click",()=>toggle(!nav.hasAttribute("data-open")));
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape" && nav.hasAttribute("data-open")) {toggle(false);trigger.focus();}
  });
  nav.addEventListener("click",event=>{
    const link=event.target.closest("a");
    if (!link) return;
    const wasOpen=nav.hasAttribute("data-open");
    toggle(false);
    if(wasOpen){
      const section=document.getElementById(link.hash.slice(1));
      section.setAttribute("tabindex","-1");
      section.focus({preventScroll:true});
    }
  });
  function update(){
    let active=0;
    const activation=document.querySelector(".masthead").offsetHeight+110;
    sections.forEach((section,i)=>{if(section.getBoundingClientRect().top<=activation) active=i;});
    links.forEach((link,i)=> i===active ? link.setAttribute("aria-current","location") : link.removeAttribute("aria-current"));
    progress.style.transform="scaleX("+Math.min(1,Math.max(0,scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)))+")";
  }
  let pending=false;
  function queue(){
    if(pending) return;
    pending=true;
    requestAnimationFrame(()=>{pending=false;update();});
  }
  addEventListener("scroll",queue,{passive:true});addEventListener("resize",queue);addEventListener("hashchange",queue);
  update();
}
