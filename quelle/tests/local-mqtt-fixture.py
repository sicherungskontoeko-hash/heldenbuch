"""Loopback-only MQTT 3.1.1/WebSocket test fixture (QoS0, retained). Not a production broker.
Supports exactly the packet types used by HbMqtt; intentionally no public binding.
Requires the local Python websockets package. Run via max-live-socket.test.js.
"""
import asyncio, struct
from websockets.asyncio.server import serve

retained = {}
clients = {}

def packet(kind, body):
    n = len(body); length = bytearray()
    while True:
        b = n % 128; n //= 128; length.append(b | (128 if n else 0))
        if not n: break
    return bytes([kind]) + bytes(length) + body

def string(s):
    b = s.encode(); return struct.pack('!H', len(b)) + b

def get_string(b, p=0):
    n = int.from_bytes(b[p:p+2], 'big'); return b[p+2:p+2+n].decode(), p+2+n

def match(f, t):
    a, b = f.split('/'), t.split('/')
    for i, x in enumerate(a):
        if x == '#': return True
        if i >= len(b) or x not in ('+', b[i]): return False
    return len(a) == len(b)

async def deliver(ws, topic, data):
    try: await ws.send(packet(0x30, string(topic)+data))
    except Exception: pass

async def handle(ws):
    clients[ws] = set()
    try:
        async for raw in ws:
            if isinstance(raw, str): continue
            pos = 1; size = 0; factor = 1
            while True:
                q = raw[pos]; pos += 1; size += (q & 127)*factor; factor *= 128
                if not q & 128: break
            body = raw[pos:pos+size]; typ = raw[0] >> 4
            if typ == 1: await ws.send(bytes([0x20, 2, 0, 0]))
            elif typ == 8:
                f, _ = get_string(body, 2); clients[ws].add(f)
                await ws.send(packet(0x90, body[:2]+b'\x00'))
                for k,v in list(retained.items()):
                    if match(f,k): await deliver(ws,k,v)
            elif typ == 10:
                f,_ = get_string(body,2); clients[ws].discard(f)
                await ws.send(packet(0xB0, body[:2]))
            elif typ == 3:
                k,p = get_string(body); v = body[p:]
                if raw[0] & 1:
                    if v: retained[k] = v
                    else: retained.pop(k,None)
                for sock,filters in list(clients.items()):
                    if any(match(f,k) for f in filters): await deliver(sock,k,v)
            elif typ == 12: await ws.send(b'\xd0\x00')
            elif typ == 14: break
    finally: clients.pop(ws, None)

async def main():
    async with serve(handle, '127.0.0.1', 0, subprotocols=['mqtt'], max_size=4_100_000, compression=None) as srv:
        print(srv.sockets[0].getsockname()[1], flush=True)
        await asyncio.Future()

if __name__ == '__main__': asyncio.run(main())
