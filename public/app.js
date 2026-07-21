const socket = io();

const status = document.getElementById("status");
const messages = document.getElementById("messages");
const input = document.getElementById("message");

const localVideo = document.getElementById("localVideo");
const remoteVideo = document.getElementById("remoteVideo");

let peer = null;
let localStream = null;

const rtcConfig = {
    iceServers: [
        {
            urls: "stun:stun.l.google.com:19302"
        }
    ]
};

function addMessage(text, type) {
    const div = document.createElement("div");
    div.className = "message " + type;
    div.innerText = text;
    messages.appendChild(div);
    messages.scrollTop = messages.scrollHeight;
}

socket.on("waiting", () => {
    status.innerText = "Waiting for stranger...";
});

socket.on("matched", () => {
    status.innerText = "Connected!";
    messages.innerHTML = "";
});

socket.on("message", (msg) => {
    addMessage(msg, "stranger");
});function createPeer() {
    peer = new RTCPeerConnection(rtcConfig);

    peer.onicecandidate = (event) => {
        if (event.candidate) {
            socket.emit("ice-candidate", event.candidate);
        }
    };

    peer.ontrack = (event) => {
        remoteVideo.srcObject = event.streams[0];
    };

    if (localStream) {
        localStream.getTracks().forEach(track => {
            peer.addTrack(track, localStream);
        });
    }
}

async function startVoice() {
    if (!localStream) {
        localStream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: true
        });

        localVideo.srcObject = localStream;
    }

    createPeer();

    const offer = await peer.createOffer();
    await peer.setLocalDescription(offer);

    socket.emit("offer", offer);
}

document.getElementById("voice").onclick = startVoice;

document.getElementById("mute").onclick = () => {
    if (!localStream) return;

    localStream.getAudioTracks().forEach(track => {
        track.enabled = !track.enabled;
    });
};
socket.on("offer", async (offer) => {
    if (!localStream) {
        localStream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: true
        });

        localVideo.srcObject = localStream;
    }

    createPeer();

    await peer.setRemoteDescription(
        new RTCSessionDescription(offer)
    );

    const answer = await peer.createAnswer();

    await peer.setLocalDescription(answer);

    socket.emit("answer", answer);
});

socket.on("answer", async (answer) => {
    if (!peer) return;

    await peer.setRemoteDescription(
        new RTCSessionDescription(answer)
    );
});

socket.on("ice-candidate", async (candidate) => {
    if (!peer) return;

    try {
        await peer.addIceCandidate(
            new RTCIceCandidate(candidate)
        );
    } catch (err) {
        console.error(err);
    }
});
socket.on("stranger_left", () => {
    status.innerText = "Stranger left. Waiting...";

    if (peer) {
        peer.close();
        peer = null;
    }

    remoteVideo.srcObject = null;
    messages.innerHTML = "";
});

document.getElementById("send").onclick = () => {
    if (!input.value.trim()) return;

    socket.emit("message", input.value);
    addMessage(input.value, "me");
    input.value = "";
};

input.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
        document.getElementById("send").click();
    }
});

document.getElementById("next").onclick = () => {
    if (peer) {
        peer.close();
        peer = null;
    }

    remoteVideo.srcObject = null;
    messages.innerHTML = "";

    socket.emit("next");
};
