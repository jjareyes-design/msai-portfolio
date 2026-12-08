// Cloudflare primero sirve los archivos de esta carpeta (index.html, photo.jpg,
// proyecto-*.jpg, resume.pdf). Este código corre solo cuando el archivo pedido
// no está aquí.

// Mi página pide ../../assets/style.css y ../../assets/feedback.js, que viven
// en el sitio de la clase. En Cloudflare mi página está en la raíz, así que esas
// rutas llegan como /assets/style.css y /assets/feedback.js. Aquí las traigo
// del sitio de la clase para que la página se vea igual.
const CLASS_ASSETS = "https://rodolfocapdevilla-au.github.io/msai-portfolio/assets/";
const SHARED_FILES = ["style.css", "feedback.js"];

export default {
  async fetch(request) {
    const url = new URL(request.url);

    const match = url.pathname.match(/^\/assets\/([^/]+)$/);
    if (match && SHARED_FILES.includes(match[1])) {
      const upstream = await fetch(CLASS_ASSETS + match[1]);
      return new Response(upstream.body, {
        status: upstream.status,
        headers: upstream.headers,
      });
    }

    return new Response("Not found", { status: 404 });
  },
};
