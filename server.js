const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*"
  }
});

app.use(express.static("public"));

let waitingUser = null;

function pairUsers(a, b) {
  a.partner = b;
  b.partner = a;

  a.emit("matched");
  b.emit("matched");
}

function unpair(socket) {
  if (!socket.partner) return;

  socket.partner.emit("stranger_left");
  socket.partner.partner = null;
  socket.partner = null;
}

io.on("connection", (socket) => {
  console.log("Connected:", socket.id);

  socket.partner = null;

  if (waitingUser && waitingUser.connected) {
    pairUsers(socket, waitingUser);
    waitingUser = null;
  } else {
    waitingUser = socket;
    socket.emit("waiting");
  }

  socket.on("message", (msg) => {
    if (socket.partner) {
      socket.partner.emit("message", msg);
    }
  });

  // ---------- WebRTC Signaling ----------

  socket.on("offer", (offer) => {
    if (socket.partner) {
      socket.partner.emit("offer", offer);
    }
  });

  socket.on("answer", (answer) => {
    if (socket.partner) {
      socket.partner.emit("answer", answer);
    }
  });

  socket.on("ice-candidate", (candidate) => {
    if (socket.partner) {
      socket.partner.emit("ice-candidate", candidate);
    }
  });

  socket.on("next", () => {
    unpair(socket);

    if (waitingUser === socket) {
      waitingUser = null;
    }

    if (waitingUser && waitingUser.connected) {
      pairUsers(socket, waitingUser);
      waitingUser = null;
    } else {
      waitingUser = socket;
      socket.emit("waiting");
    }
  });  socket.on("disconnect", () => {
    console.log("Disconnected:", socket.id);

    if (waitingUser === socket) {
      waitingUser = null;
    }

    unpair(socket);
  });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});
<video id="localVideo" autoplay muted playsinline></video>
<video id="remoteVideo" autoplay playsinline></video>
