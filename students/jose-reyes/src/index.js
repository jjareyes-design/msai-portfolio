// Cloudflare primero sirve los archivos de esta carpeta (index.html, photo.jpg,
// proyecto-*.jpg, resume.pdf). Este código corre solo cuando el archivo pedido
// no está aquí.

// Mi página pide ../../assets/style.css y ../../assets/feedback.js, que viven
// en el sitio de la clase. En Cloudflare mi página está en la raíz, así que esas
// rutas llegan como /assets/style.css y /assets/feedback.js. Aquí las traigo
// del sitio de la clase para que la página se vea igual.
const CLASS_ASSETS = "https://rodolfocapdevilla-au.github.io/msai-portfolio/assets/";
const SHARED_FILES = ["style.css", "feedback.js"];

// Límites del formulario de contacto (en caracteres).
const MAX_NAME = 100;
const MAX_EMAIL = 200;
const MAX_MESSAGE = 5000;
const MAX_BODY_BYTES = 30000; // tope de seguridad para todo el envío

function reply(status, text) {
  return new Response(text, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

// Revisa el formulario. Devuelve [estado, motivo] si hay un problema, o los datos si todo está bien.
async function checkContact(request) {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > MAX_BODY_BYTES) return [413, "Message too large"];

  let form;
  try {
    form = await request.formData();
  } catch {
    return [400, "Invalid form"];
  }

  const get = (key) => String(form.get(key) ?? "").trim();
  const name = get("name");
  const email = get("email");
  const message = get("message");
  const trap = String(form.get("website") ?? "");

  // Casilla oculta: solo los robots la llenan.
  if (trap !== "") return [400, "Rejected"];

  if (!name || !email || !message) return [400, "All fields are required"];
  if (Array.from(name).length > MAX_NAME) return [400, "Name is too long (max 100)"];
  if (Array.from(email).length > MAX_EMAIL) return [400, "Email is too long (max 200)"];
  if (Array.from(message).length > MAX_MESSAGE) return [400, "Message is too long (max 5000)"];

  // Correo con forma válida (necesario para el Reply-To).
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return [400, "Invalid email"];

  return { name, email, message };
}

// Envía el correo con Resend. El destino SIEMPRE es CONTACT_TO (guardado en
// Cloudflare), nunca una dirección escrita en el formulario.
async function sendEmail(env, { name, email, message }) {
  if (!env.RESEND_API_KEY || !env.CONTACT_TO) throw new Error("missing config");
  const oneLine = (t) => t.replace(/[\r\n]+/g, " ");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: "onboarding@resend.dev",
      to: [env.CONTACT_TO],
      reply_to: email,
      subject: `New message from ${oneLine(name)}`,
      text: `Name: ${oneLine(name)}\nEmail: ${email}\n\n${message}`,
    }),
  });
  if (!res.ok) throw new Error(`resend ${res.status}`);
}

const FAIL = "Something went wrong. Please try again.";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/contact") {
      if (request.method !== "POST") return reply(405, "Method not allowed");
      const result = await checkContact(request);
      if (Array.isArray(result)) return reply(result[0], result[1]);
      try {
        await sendEmail(env, result);
      } catch {
        return reply(502, FAIL);
      }
      return reply(200, "Thank you! Your message was sent.");
    }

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
