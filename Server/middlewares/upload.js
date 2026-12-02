// Upload das fotos dos pets (multer)
// Pasta das fotos: no PC, Server/img.
// No Azure: a variável UPLOAD_DIR aponta para /home/data/img, que não é apagada ao publicar o código de novo.
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const pastaUploads = process.env.UPLOAD_DIR || path.join(__dirname, "..", "img");

if (!fs.existsSync(pastaUploads)) {
    fs.mkdirSync(pastaUploads, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, pastaUploads),
    filename: (req, file, cb) => {
        const extensao = path.extname(file.originalname);
        cb(null, `${Date.now()}-${Math.round(Math.random() * 1E9)}${extensao}`);
    },
});

const upload = multer({ storage });

module.exports = { upload, pastaUploads };
