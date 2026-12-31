// Applies the saved theme (or the system one) before the first paint, so dark
// mode never flashes light. Kept tiny and dependency-free on purpose.
export const themeScript = `(function(){try{var t=localStorage.getItem("theme");var d=t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;
