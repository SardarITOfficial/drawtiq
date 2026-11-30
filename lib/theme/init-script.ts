export const THEME_STORAGE_KEY = "drawtiq-theme";

/**
 * Runs in <head> before the page paints: applies the theme the visitor chose
 * last time, so a reload never flashes or switches back to light.
 */
export const THEME_INIT_SCRIPT = `try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t}catch(e){}`;
