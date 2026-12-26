import { COPY_FRAGMENT, FILM_FRAGMENT, PORTRAIT_FRAGMENT, PORTRAIT_VERTEX, SCREEN_VERTEX } from "./shaders";

const PORTRAIT_POINTS = 120 * 148 * 6;

function link(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const logs = gl.getAttachedShaders(program).map((shader) => gl.getShaderInfoLog(shader));
    throw new Error(gl.getProgramInfoLog(program) + logs.join("\n"));
  }
  const locations = {};
  return { program, at: (name) => (locations[name] ??= gl.getUniformLocation(program, name)) };
}

export function createRenderer(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) return null;

  const film = link(gl, SCREEN_VERTEX, FILM_FRAGMENT);
  const portrait = link(gl, PORTRAIT_VERTEX, PORTRAIT_FRAGMENT);
  const copy = link(gl, SCREEN_VERTEX, COPY_FRAGMENT);
  const anisotropy = gl.getExtension("EXT_texture_filter_anisotropic");

  const createTexture = (target = gl.TEXTURE_2D) => {
    const texture = gl.createTexture();
    gl.bindTexture(target, texture);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (anisotropy) gl.texParameterf(target, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return texture;
  };

  // srgb: la tarjeta pasa los colores a luz lineal al leerlos
  const upload = (image, srgb = true) => {
    const texture = createTexture();
    gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    return texture;
  };

  const attach = (unit, target, texture, program, name) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(target, texture);
    gl.uniform1i(program.at(name), unit);
  };

  const black = createTexture();
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  gl.generateMipmap(gl.TEXTURE_2D);
  const blackLayers = createTexture(gl.TEXTURE_2D_ARRAY);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, 1, 1, 4);

  let width = 1;
  let height = 1;
  let scale = 1;

  // Sin tarjeta gráfica el navegador dibuja con el procesador, mucho más despacio
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const device = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "";
  const isSoftware = /swiftshader|llvmpipe|basic render|software/i.test(device);

  return {
    isSoftware,
    upload,

    uploadLayers(canvases) {
      const texture = createTexture(gl.TEXTURE_2D_ARRAY);
      const [{ width: w, height: h }] = canvases;
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h, canvases.length);
      canvases.forEach((layer, index) => {
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, index, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, layer);
      });
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      return texture;
    },

    // La portada se vuelve a pintar en cada fotograma porque la cara gira
    createCover(background, photo, relief, rect) {
      const { width: w, height: h } = background;
      const textures = { background: upload(background), photo: upload(photo), relief: upload(relief, false) };
      const result = createTexture();
      gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.SRGB8_ALPHA8, w, h);
      const target = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, result, 0);
      const depth = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);

      return {
        texture: result,
        paint(turn, light) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, target);
          gl.viewport(0, 0, w, h);
          gl.clear(gl.DEPTH_BUFFER_BIT);
          gl.useProgram(copy.program);
          attach(0, gl.TEXTURE_2D, textures.background, copy, "uImage");
          gl.uniform2f(copy.at("uResolution"), w, h);
          gl.drawArrays(gl.TRIANGLES, 0, 3);

          gl.useProgram(portrait.program);
          gl.enable(gl.DEPTH_TEST);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          attach(0, gl.TEXTURE_2D, textures.photo, portrait, "uPhoto");
          attach(1, gl.TEXTURE_2D, textures.relief, portrait, "uRelief");
          gl.uniform4f(portrait.at("uRect"), ...rect);
          gl.uniform2f(portrait.at("uTurn"), ...turn);
          gl.uniform3f(portrait.at("uLight"), ...light);
          gl.drawArrays(gl.TRIANGLES, 0, PORTRAIT_POINTS);
          gl.disable(gl.DEPTH_TEST);
          gl.disable(gl.BLEND);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, result);
          gl.generateMipmap(gl.TEXTURE_2D);
        },
      };
    },

    resize(quality) {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      scale = Math.min(window.devicePixelRatio || 1, 1.75) * quality;
      const size = [Math.round(width * scale), Math.round(height * scale)];
      if (canvas.width === size[0] && canvas.height === size[1]) return;
      [canvas.width, canvas.height] = size;
    },

    draw(shot) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(film.program);
      attach(0, gl.TEXTURE_2D, shot.content ?? black, film, "uContent");
      attach(1, gl.TEXTURE_2D_ARRAY, shot.layers ?? blackLayers, film, "uLayers");
      gl.uniform2f(film.at("uResolution"), canvas.width, canvas.height);
      gl.uniform2f(film.at("uCenter"), shot.center[0] * scale, shot.center[1] * scale);
      gl.uniform1f(film.at("uFocal"), shot.focal * scale);
      gl.uniform3f(film.at("uTarget"), ...shot.target);
      gl.uniform2f(film.at("uSize"), ...shot.size);
      gl.uniform2f(film.at("uLamp"), ...shot.lamp);
      gl.uniform1i(film.at("uQuick"), shot.quick ? 1 : 0);
      gl.uniform4f(film.at("uActive"), ...shot.active);
      for (const name of ["Distance", "Elevation", "Yaw", "Time", "House", "Explode", "Power", "Window", "Scroll", "Macro"]) {
        gl.uniform1f(film.at(`u${name}`), shot[name.toLowerCase()]);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },

    destroy() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
