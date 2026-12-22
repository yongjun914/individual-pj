"use client";

import Image from "next/image";
import { useState } from "react";

type Platform = "iphone" | "galaxy";

const WEBHOOK_URL = "https://individual-pj.vercel.app/api/payments";

/** 폰 설정 안내: 아이폰(단축어) / 갤럭시(MacroDroid) 탭 */
export function SetupGuide() {
  const [platform, setPlatform] = useState<Platform>("iphone");

  return (
    <section className="space-y-4 rounded-2xl bg-zinc-100 p-4 text-sm dark:bg-zinc-900">
      <h2 className="font-medium">폰 설정 방법</h2>

      <div role="tablist" aria-label="폰 종류" className="grid grid-cols-2 gap-2">
        <TabButton active={platform === "iphone"} onClick={() => setPlatform("iphone")}>
          아이폰
        </TabButton>
        <TabButton active={platform === "galaxy"} onClick={() => setPlatform("galaxy")}>
          갤럭시 (안드로이드)
        </TabButton>
      </div>

      <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800 dark:bg-amber-950 dark:text-amber-200">
        은행·카드사의 문자(SMS) 알림은 보통 월 300~900원 요금이 있어요. 토스뱅크는 문자 알림이 없어서 연동할 수
        없어요.
      </p>

      {platform === "iphone" ? <IphoneGuide /> : <GalaxyGuide />}
    </section>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`h-11 rounded-xl border text-sm font-medium transition ${
        active
          ? "border-blue-600 bg-white text-blue-700 dark:bg-zinc-950 dark:text-blue-300"
          : "border-zinc-300 text-zinc-600 hover:bg-white/60 dark:border-zinc-700 dark:text-zinc-400"
      }`}
    >
      {children}
    </button>
  );
}

function IphoneGuide() {
  return (
    <div className="space-y-6">
      <Part title="준비">
        <Step n={1} title="은행·카드 앱에서 알림을 '문자(SMS)'로 바꿔요">
          <p>아이폰은 앱 푸시나 카카오톡 알림을 읽지 못해서, 반드시 문자로 받아야 해요.</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>카카오뱅크: 설정 → 입출금/카드결제 알림 → SMS(유료)</li>
            <li>KB국민카드: KB Pay → ☰ → 설정 → 카드사용 알림 → SMS</li>
          </ul>
          <Shot src="/guides/iphone/01-bank-sms.webp" width={600} height={678} alt="카카오뱅크 입출금 알림을 SMS(유료)로 고른 화면" />
          <Tip>카드 결제 문자와 통장 출금 문자를 둘 다 받으면 같은 지출이 두 번 생겨요. 지출은 한쪽만 받으세요.</Tip>
        </Step>

        <Step n={2} title="위에서 토큰을 발급하고 두 값을 복사해 둬요">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <b>웹훅 주소</b>: <Code>{WEBHOOK_URL}</Code>
            </li>
            <li>
              <b>헤더 Authorization 값</b>: <Code>Bearer …</Code>로 시작하는 한 줄 전체
            </li>
          </ul>
          <Tip>
            토큰은 발급할 때 한 번만 보여요. PC에서 발급했다면 카카오톡 &lsquo;나와의 채팅&rsquo;에 붙여 넣어 폰으로 옮기고,
            설정을 마친 뒤 그 메시지는 지워 주세요.
          </Tip>
        </Step>

        <Step n={3} title="알림 문자를 한 번 받아 보내는 번호를 확인해요">
          <p>입금이나 결제를 한 번 해서 문자를 받아 보세요. 그 문자를 보낸 번호가 자동화의 조건이 돼요.</p>
          <Shot src="/guides/iphone/02-sms.webp" width={600} height={248} alt="카카오뱅크 입금 알림 문자 예시" />
          <Tip>예: 카카오뱅크는 1599-3333. 메시지 앱의 &lsquo;알 수 없는 발신자&rsquo; 폴더로 갔을 수 있으니, 번호를 연락처에 저장해 두면 좋아요.</Tip>
        </Step>
      </Part>

      <Part title="자동화 만들기 (단축어 앱)">
        <Step n={4} title="새 자동화에서 '메시지' 트리거를 골라요">
          <p>
            단축어 앱 → 아래 <b>자동화</b> 탭 → 오른쪽 위 <b>+</b> → 검색에 &lsquo;메시지&rsquo; →{" "}
            <b>&lsquo;메시지: 다음 조건에 맞는 메시지를 수신할 때&rsquo;</b>를 골라요.
          </p>
          <Tip>메시지 찾기·메시지 보내기·메시지 앱에서 검색 같은 항목은 다른 기능이니 고르지 마세요.</Tip>
        </Step>

        <Step n={5} title="'보낸 사람'에 은행 번호를 넣어요">
          <p>
            <b>보낸 사람</b> → 3번에서 확인한 번호(예: 1599-3333)를 넣어요. &lsquo;메시지에 포함&rsquo; 같은 필터는 추가하지 않아요. 그래야 입금·출금 문자를 모두 받아요.
          </p>
          <Shot src="/guides/iphone/03-trigger.webp" width={600} height={261} alt="보낸 사람이 1599-3333으로 설정된 트리거" />
        </Step>

        <Step n={6} title="확인 없이 바로 실행되게 해요">
          <p>
            조건 옆 파란 <b>⌄</b>를 눌러 <b>자동화: 켬</b>, <b>실행 전에 확인: 끔</b>으로 맞춰요. 이걸 켜 두면 문자가 올 때마다 직접 눌러야 해요.
          </p>
          <Shot src="/guides/iphone/04-run-settings.webp" width={600} height={395} alt="자동화 켬, 실행 전에 확인 끔" />
        </Step>

        <Step n={7} title="'URL의 콘텐츠 가져오기' 동작을 추가해요">
          <p>
            아래 <b>검색</b>창에 &lsquo;URL의 콘텐츠 가져오기&rsquo;를 입력해 추가하고, 파란 <b>URL</b> 자리에 웹훅 주소를 붙여 넣어요.
          </p>
          <Shot src="/guides/iphone/05-url.webp" width={600} height={267} alt="웹훅 주소를 넣은 URL의 콘텐츠 가져오기 동작" />
        </Step>

        <Step n={8} title="메소드를 POST로, 헤더에 토큰을 넣어요">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <b>메소드</b>: GET을 눌러 <b>POST</b>로 바꿔요. (POST로 바꿔야 &lsquo;본문 요청&rsquo; 칸이 나타나요)
            </li>
            <li>
              <b>헤더 &gt;</b> → 새로운 헤더 추가 → 키 <Code>Authorization</Code>, 값은 복사해 둔 <Code>Bearer …</Code> 한 줄 전체 (Bearer 뒤 띄어쓰기 포함)
            </li>
          </ul>
        </Step>

        <Step n={9} title="본문에 문자 내용을 넣어요">
          <p>
            <b>본문 요청</b> → <b>JSON</b> → 새로운 필드 추가 → <b>텍스트</b> → 키 <Code>text</Code>. 값 칸을 누르고 키보드 위 변수 막대에서{" "}
            <b>&lsquo;단축어 입력&rsquo;</b>을 골라요.
          </p>
          <Shot src="/guides/iphone/06-body.webp" width={600} height={369} alt="메소드 POST, 본문 JSON, text에 단축어 입력" />
        </Step>

        <Step n={10} title="'단축어 입력'의 유형이 텍스트인지 확인해요">
          <p>
            파란 &lsquo;단축어 입력&rsquo;을 누르면 나오는 창에서 <b>유형: 텍스트</b>, 받기: <b>텍스트 ✓</b>면 맞아요. 그대로 닫으면 돼요.
          </p>
          <Shot src="/guides/iphone/07-input-type.webp" width={600} height={861} alt="단축어 입력 유형 텍스트" narrow />
        </Step>

        <Step n={11} title="저장하고 이름을 바꿔요">
          <p>
            왼쪽 위 <b>&lt;</b>를 누르면 저장돼요. 맨 위 이름을 눌러 &lsquo;학생회 포털 연동&rsquo;처럼 바꿔 두면 나중에 찾기 쉬워요.
          </p>
        </Step>
      </Part>

      <Part title="테스트">
        <Step n={12} title="1원 입금이나 소액 결제로 확인해요">
          <p>
            문자가 오고 몇 초 뒤 이 화면을 새로고침하면 위 <b>&lsquo;최근 받은 문자&rsquo;</b>에 나타나요. 입금은 수입으로, 출금·결제는
            &lsquo;영수증 필요&rsquo; 지출로 기록돼요.
          </p>
        </Step>
      </Part>

      <Troubleshoot />
    </div>
  );
}

function GalaxyGuide() {
  return (
    <div className="space-y-6">
      <p className="text-zinc-600 dark:text-zinc-400">
        안드로이드는 문자뿐 아니라 은행 앱 푸시 알림도 읽을 수 있어서, 문자 요금 없이 연동할 수도 있어요. (갤럭시 화면 캡처는
        아직 없어요. 화면 이름은 앱 버전에 따라 조금 다를 수 있어요.)
      </p>

      <Part title="준비">
        <Step n={1} title="MacroDroid 앱을 설치하고 토큰 값을 복사해 둬요">
          <p>
            Play 스토어에서 <b>MacroDroid</b>를 설치해요. 위에서 토큰을 발급해 <b>웹훅 주소</b>와 <b>Bearer …</b> 값을 복사해 둬요.
          </p>
        </Step>
      </Part>

      <Part title="매크로 만들기">
        <Step n={2} title="트리거를 골라요">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              문자로 받는 경우: <b>트리거 추가 → 전화/SMS → SMS 수신</b> → 보낸 사람에 은행·카드사 번호
            </li>
            <li>
              앱 푸시로 받는 경우: <b>트리거 추가 → 기기 이벤트 → 알림</b> → 은행·카드 앱 선택 (알림 접근 권한 허용)
            </li>
          </ul>
        </Step>
        <Step n={3} title="'HTTP 요청' 동작을 추가해요">
          <p>
            <b>동작 추가 → 웹 상호작용 → HTTP 요청</b> → 방법 <b>POST</b>, URL에 웹훅 주소.
          </p>
        </Step>
        <Step n={4} title="헤더와 본문을 넣어요">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              헤더: <Code>Authorization</Code> = <Code>Bearer …</Code> 한 줄 전체
            </li>
            <li>
              본문 형식 <Code>application/json</Code>, 내용 <Code>{'{"text": "…"}'}</Code> — … 자리에 매직 텍스트에서 &lsquo;SMS 메시지 내용&rsquo;(알림이면
              &lsquo;알림 텍스트&rsquo;)을 넣어요.
            </li>
          </ul>
        </Step>
        <Step n={5} title="저장하고 백그라운드 실행을 허용해요">
          <p>매크로를 저장하고, 설정에서 MacroDroid의 배터리 최적화를 &lsquo;제한 없음&rsquo;으로 바꿔요. 그래야 화면이 꺼져 있어도 실행돼요.</p>
        </Step>
      </Part>

      <Part title="테스트">
        <Step n={6} title="1원 입금이나 소액 결제로 확인해요">
          <p>
            이 화면을 새로고침해 위 <b>&lsquo;최근 받은 문자&rsquo;</b>에 나타나는지 확인해요.
          </p>
        </Step>
      </Part>

      <Troubleshoot />
    </div>
  );
}

function Troubleshoot() {
  return (
    <div className="space-y-2 rounded-xl bg-white p-3 dark:bg-zinc-950">
      <h3 className="font-medium">안 될 때</h3>
      <ul className="list-disc space-y-1 pl-5 text-zinc-700 dark:text-zinc-300">
        <li>
          <b>아무것도 안 뜸</b>: 메소드가 POST인지, 헤더 값에 &lsquo;Bearer &rsquo;가 들어 있는지, 본문 키가 소문자 <Code>text</Code>인지,
          &lsquo;실행 전에 확인&rsquo;이 꺼져 있는지 확인해요.
        </li>
        <li>
          <b>&lsquo;해석하지 못함&rsquo;으로 뜸</b>: 연결은 성공한 거예요. 처음 보는 문자 형식이라 그래요. 원문을 개발자에게 알려 주세요.
        </li>
        <li>
          <b>토큰 오류</b>: 토큰이 폐기됐거나 잘못 붙여 넣었어요. 새로 발급해서 다시 넣어 주세요.
        </li>
      </ul>
    </div>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{title}</h3>
      <ol className="space-y-4">{children}</ol>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden="true"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white"
      >
        {n}
      </span>
      <div className="min-w-0 flex-1 space-y-2 text-zinc-700 dark:text-zinc-300">
        <p className="font-medium text-zinc-900 dark:text-zinc-100">{title}</p>
        {children}
      </div>
    </li>
  );
}

function Shot({ src, width, height, alt, narrow }: { src: string; width: number; height: number; alt: string; narrow?: boolean }) {
  return (
    <Image
      src={src}
      width={width}
      height={height}
      alt={alt}
      sizes="(max-width: 640px) 80vw, 320px"
      className={`h-auto w-full rounded-xl border border-zinc-200 dark:border-zinc-800 ${narrow ? "max-w-[220px]" : "max-w-[320px]"}`}
    />
  );
}

function Tip({ children }: { children: React.ReactNode }) {
  return <p className="text-xs text-zinc-500">{children}</p>;
}

function Code({ children }: { children: React.ReactNode }) {
  return <code className="break-all rounded bg-white px-1 py-0.5 font-mono text-xs dark:bg-zinc-950">{children}</code>;
}
