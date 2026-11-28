#!/usr/bin/env python3
"""Local MQTT 3.1.1 subset fixture over real WebSockets. NOT a production broker.
Only CONNECT/SUBSCRIBE/QoS1 PUBLISH/PUBACK/PING; one injected PUBACK loss.
No external traffic. Real aedes/mosquitto remains a separate acceptance gate.
"""
import asyncio, struct
from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed
peers, retained = {}, {}
pid=0
dropped=False

def u16(n): return struct.pack('>H',n)
def st(b): return u16(len(b))+b
def pkt(t,b):
    n=len(b); out=bytearray([t])
    while True:
        x=n%128;n//=128;out.append(x | (128 if n else 0))
        if not n:return bytes(out)+b

def parse(raw):
    i=1;n=0;m=1
    while True:
        x=raw[i];i+=1;n+=(x&127)*m
        if not x&128:break
        m*=128
        if i>5:raise ValueError('length')
    if len(raw)!=i+n:raise ValueError('fixture expects one packet')
    return raw[0],raw[i:]

def string(b,p=0):
    n=int.from_bytes(b[p:p+2],'big');return b[p+2:p+2+n],p+2+n

async def publish(ws,topic,payload,retain=False):
    global pid
    pid=pid%65535+1
    await ws.send(pkt(0x33 if retain else 0x32,st(topic)+u16(pid)+payload))

async def handler(ws):
    global dropped
    try:
        async for raw in ws:
            t,b=parse(raw);kind=t>>4
            if kind==1:
                name,p=string(b)
                assert name==b'MQTT' and b[p:p+4]==bytes([4,2,0,60])
                cid,_=string(b,p+4);peers[ws]=[cid,None]
                await ws.send(pkt(0x20,b'\x00\x00'))
            elif kind==8:
                topic,p=string(b,2);assert b[p:]==b'\x01' and topic.endswith(b'/#')
                peers[ws][1]=topic[:-1];await ws.send(pkt(0x90,b[:2]+b'\x01'))
                for k,v in list(retained.items()):
                    if k.startswith(topic[:-1]):await publish(ws,k,v,True)
            elif kind==3:
                assert (t>>1)&3==1
                topic,p=string(b);ident=b[p:p+2];payload=b[p+2:]
                if t&1:retained[topic]=payload
                for other,(_,prefix) in list(peers.items()):
                    if prefix and topic.startswith(prefix):
                        try:await publish(other,topic,payload)
                        except ConnectionClosed:pass
                # Deliver one intent, then disconnect its sender before PUBACK.
                if not dropped and peers[ws][0]==b'player2' and topic.endswith(b'/intent'):
                    dropped=True;await ws.close();break
                await ws.send(pkt(0x40,ident))
            elif kind==4:assert len(b)==2
            elif kind==12:await ws.send(pkt(0xd0,b''))
            else:raise ValueError('unsupported fixture packet '+str(kind))
    except ConnectionClosed:pass
    finally:peers.pop(ws,None)

async def main():
    async with serve(handler,'127.0.0.1',0,subprotocols=['mqtt'],max_size=1024*1024) as server:
        print(server.sockets[0].getsockname()[1],flush=True)
        await asyncio.Future()
asyncio.run(main())
