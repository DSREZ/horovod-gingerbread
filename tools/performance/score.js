    // The musical clock starts 8.75 seconds into the performance. The controls below
    // are the same responsive DOM keys, steps and dials as the shipping page.
    const stamp=()=>p.evaluate(()=>window.performanceTake.stamp());
    const clock0=(await stamp()).audio + origin - (await time());
    let zero=clock0;
    async function at(t) {
      await p.waitForFunction(a=>window.performanceTake.outlet.context.currentTime>=a,zero+t,{polling:8,timeout:14000});
    }
    const play=async(t,letters,ms,label)=>{
      await at(t-.018);
      await chord([...letters].map(k=>'Key'+k.toUpperCase()),ms,label||letters.toUpperCase());
    };
    const sel=async(t,track)=>{await at(t);await voice(track)};
    const change=async(t,track,n)=>{await at(t);await step(track,n)};
    const fx=async(t,which,value)=>{await at(t);await knob(which,value)};
    async function hunt(t,n){
      await at(t-.48);
      const cell=p.locator('.wr-step[data-track=bell][data-index="'+(n-1)+'"]');
      const [x,y]=await cell.evaluate(e=>{const c=new DOMPoint().matrixTransform(e.getScreenCTM());return[c.x,c.y]});
      await p.keyboard.down('Shift');await p.mouse.click(x,y);await p.keyboard.up('Shift');
      await at(t);await p.locator('#steal').click();await mark('Стащить');await p.mouse.move(1370,850);
      console.log('Target',n,await cell.getAttribute('data-armed'));
    }
    async function handback(t){
      await at(t);await p.locator('#steal').click();await mark('Вернуть');await p.mouse.move(1370,850);
    }
    const line=async seq=>{for(const n of seq)await play(...n)};
    const B='bell',L='bass',K='kick';
    await at(0);await mark('Начало фильма');console.log('Opening',origin);
    // Legato keyboard gestures. Keep each key down through the next attack.
    const roll=async(t,letters,interval,hold,label)=>{
      const keys=[...letters].map(k=>'Key'+k.toUpperCase())
      for(let j=0;j<keys.length;j++) {
        await at(t+j*interval-.012)
        await p.keyboard.down(keys[j])
      }
      await mark(label || 'Перебор · '+letters.toUpperCase())
      await at(t+(keys.length-1)*interval+hold)
      for(const key of keys) await p.keyboard.up(key)
    }
    const slide=async(t,v)=>{await at(t);await glide(v)}
    const clearMouse=()=>p.mouse.move(1388,856)
    // A rubato prelude. The last two beats settle into the transport.
    await roll(.38,'vnq',.42,.51,'Фа мажор · вступление')
    await line([[2.19,'w',390],[2.76,'q',520]])
    await roll(3.77,'xvn',.38,.49,'Ответ в ре миноре')
    await play(5.43,'j',385)
    await roll(6.14,'zbq',.27,.41,'Открытая квинта')
    await line([[7.49,'n',320],[8.02,'b',310]])
    await at(8.68);await p.locator('#play').click();await mark('Играть')
    zero=(await stamp()).audio+.035-8.75
    await clearMouse()
    const bar=n=>8.75+2*n
    // First eight bars. Only three keys on the ring, the bass holds its chords.
    await fx(9.14,'cutoff',.645)
    await roll(11.02,'xn',.22,.31)
    await line([[13.23,'v',405],[14.27,'w',253],[15.75,'b',340]])
    await change(16.55,B,4)
    await line([[17.75,'q',440],[19.74,'n',380],[21.74,'j',330]])
    await change(22.5,L,11);await change(23.61,K,1)
    // Answer. Let the soft pulse enter below the second phrase.
    await sel(24.77,B);await fx(25.24,'echo',.13)
    await roll(26.97,'cbq',.16,.33)
    await line([[29.75,'xn',470],[31.78,'q',335],[32.29,'b',204]])
    await change(32.96,K,9);await change(34.15,B,16)
    await fx(35.32,'cutoff',.715)
    await line([[37.25,'xv',410],[38.25,'b',285]])
    // Take the pickup of bar 16. F5 at 40.64 s, then F3.
    await hunt(39.41,16)
    await roll(42.97,'zb',.22,.43)
    await line([[45.75,'nq',365],[47.73,'x',445],[49.75,'bj',390]])
    await slide(50.52,25);await clearMouse()
    await play(53.75,'xv',475);await handback(54.85)
    // A minor turn. Remove the pickup, let the bass move between phrases.
    await change(56.11,B,16);await change(57.24,L,7)
    await sel(58.41,B)
    await line([[59.75,'cq',455],[61.75,'j',365],[62.24,'q',260],[63.76,'vn',410]])
    await change(64.39,B,4)
    await roll(65.05,'bjw',.23,.26)
    await roll(67.10,'xvn',.23,.31)
    await line([[69.25,'b',310],[69.77,'m',355],[70.24,'w',240],[71.74,'cq',410]])
    // The opening returns with a second theft. Downbeat and replies stay apart.
    await change(72.31,B,16);await hunt(73.65,16)
    await fx(75.31,'echo',.2)
    await line([[77.74,'v',335],[79.74,'zb',445],[81.72,'n',450]])
    await handback(83.58)
    await slide(83.85,5);await change(84.73,K,9);await change(85.1,L,7)
    await change(85.56,B,16);await change(86.05,L,11);await change(86.9,K,1)
    await change(87.71,B,7);await fx(88.31,'cutoff',.51)
    // Unaccompanied hands answer the two remaining notes over a held harmony.
    await roll(bar(40)+.26,'xnq',.26,.39)
    await roll(bar(41)+.23,'zcn',.26,.38)
    await roll(bar(42)+.22,'xvj',.26,.42)
    await line([[95.23,'n',320],[95.76,'q',460]])
    await fx(96.28,'echo',.27)
    await roll(97.24,'bjw',.24,.4)
    await line([[99.24,'xn',467],[100.27,'v',236],[101.24,'j',430],[102.26,'w',215]])
    await roll(102.98,'ns',.22,.44,'Доминанта к ре минору')
    // Crescendo. Notes are added in the gaps that the hands just played.
    await change(104.26,B,7);await fx(105.25,'cutoff',.695)
    await change(106.34,L,11);await change(107.38,K,1)
    await sel(108.47,B);await fx(109.12,'echo',.12)
    await line([[111.24,'b',250],[111.76,'j',350],[112.25,'w',205],[113.74,'nq',397]])
    await change(114.34,K,9);await change(115.53,B,4)
    await slide(116.39,24);await change(117.45,B,16)
    await change(118.16,L,7);await hunt(119.11,4)
    await line([[121.75,'xv',340],[123.74,'b',430],[125.74,'n',385],[126.25,'q',235]])
    await fx(127.53,'cutoff',.78);await clearMouse()
    await roll(131.06,'vnq',.19,.44)
    await play(133.75,'jw',420)
    await handback(134.55);await slide(135.36,37)
    // High refrain. Leave the top register to the sequencer.
    await line([[137.75,'xvj',475,'Си-бемоль мажор'],[139.74,'zcb',398,'До мажор'],
      [141.75,'cnq',441,'Ля минор'],[143.73,'xvn',517,'Ре минор']])
    await change(144.38,B,16)
    await roll(145.05,'bjw',.21,.39);await roll(147.02,'vnq',.23,.28)
    await fx(148.35,'echo',.18);await line([[149.25,'j',340],[150.23,'w',221],[151.76,'cb',376]])
    // Unwind over the eight-bar reply, one voice at a time.
    await slide(152.28,10);await change(153.34,L,7);await change(154.33,K,9)
    await change(155.65,B,4);await fx(156.44,'cutoff',.6)
    await line([[157.75,'xv',395],[159.76,'n',372]])
    await change(160.25,L,11);await change(161.47,K,1);await change(162.32,B,7)
    await roll(163.05,'vnq',.25,.33)
    await play(165.75,'bj',388)
    await fx(166.46,'echo',.22);await fx(167.37,'cutoff',.525)
    // Bb major → B-flat minor → F/C → F. Lift the transport keys after
    // their final attacks, then let the keyboard ring out before Stop.
    await roll(169.03,'xvj',.23,.41)
    await roll(171.02,'svj',.25,.43)
    await change(172.24,B,11)
    await line([[173.22,'q',380],[173.78,'b',365],[174.25,'c',305]])
    await change(175.16,B,1);await change(175.58,L,1);await sel(175.96,B)
    await roll(176.21,'vnqr',.215,.78,'Финал · фа мажор')
    await clearMouse();await at(179.60);await p.locator('#play').click();await mark('Стоп')
    await clearMouse();await at(180.14)
