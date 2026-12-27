import {useLayoutEffect} from 'react'
import {flushSync} from 'react-dom'
import {createRoot} from 'react-dom/client'
import '@horovod/theme.css'
import '@horovod/wreath.css'
import '@horovod/console.css'
import {mountControls, unmountControls} from '@horovod/control'
import {bindConsoleDials, unbindConsoleDials} from '@horovod/console'
import wordmark from '@horovod/assets/khorovod-title.png'
import {Grinch} from './Grinch'
import {SnowWindow} from './SnowWindow'
import {Ornament} from './Ornament'
import {Console, confectionery} from '@instrument'
import {SweetTray, TransportConfection} from './Confectionery'
import {Wreath} from './Artwork'
import {CandyCane} from './CandyCane'
import {bindThread} from './thread'

export function Transport() {
  return <header className="instrument-head">
    <div className="name-block">
      <span className="maker"><span>Спущенная</span><b>петля</b></span>
      <h1><img className="wordmark" src={wordmark} alt="Хоровод" width="1346" height="290"/></h1>
    </div>
    <div className="transport">
      {confectionery && <SweetTray transport/>}
      <label className="tempo"><input id="bpm" type="number" min={45} max={220} defaultValue={120}
        aria-label="Темп, ударов в минуту"/><span>BPM</span></label>
      <button id="play" title="Запустить или остановить круг. Для остановки можно нажать Esc" type="button" className="switch-play">{confectionery && <TransportConfection kind="play"/>}<i aria-hidden="true"/><span data-label="">Играть</span></button>
      <button id="auto" title="Автоматическая аранжировка. Можно продолжать играть поверх неё" type="button" className="switch-auto" aria-pressed={false}>{confectionery && <TransportConfection kind="auto"/>}Авто</button>
      <button id="reset" type="button" className="switch-reset" title="Остановить игру и вернуть исходные ноты, темп и эффекты">
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3.3 7A7.1 7.1 0 1 1 3.4 13M3 2.8v4.8h4.8"/>
        </svg>
        Сброс
      </button>
    </div>
  </header>
}

export function WinterStage() {
  return <figure className="theatre" aria-label="Гринч тянет ёлочный шар леденцовой тростью из-за пряничного пульта">
    <SnowWindow/>
    <span className="actor-rig"><CandyCane/><Grinch/></span>
  </figure>
}

export function App({host}: {host: HTMLElement}) {
  useLayoutEffect(()=>{
    mountControls()
    bindConsoleDials()
    const detachThread=bindThread(host)
    return ()=>{
      detachThread()
      unbindConsoleDials()
      unmountControls()
    }
  },[host])
  return <>
    <Transport/>
    <main className="workbench">
      <Wreath/>
      <div className="desk"><WinterStage/><Console/></div>
      <svg className="thread-overlay" aria-hidden="true" preserveAspectRatio="none">
        <path className="flying-stitch"/>
        <g className="stolen-orb"><Ornament/></g>
      </svg>
    </main>
  </>
}

const host=document.getElementById('horovod')
if (!host) throw new Error('Не найден корневой элемент #horovod.')
const root=createRoot(host)
flushSync(()=>root.render(<App host={host}/>))
window.addEventListener('pagehide', event=>{if(!event.persisted)root.unmount()})
