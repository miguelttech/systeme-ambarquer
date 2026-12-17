/** Theme clair / sombre : cle de stockage et script applique avant le premier affichage (pas de flash). */
export const CLE_THEME = "opharm-theme";

export const SCRIPT_THEME = `(function(){try{var c=localStorage.getItem("${CLE_THEME}")||"systeme";var s=c==="sombre"||(c==="systeme"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("sombre",s)}catch(e){}})();`;
