# 빈 무대 · An empty stage

## 한국어

곡 하나에 나만의 무대를 만드는 틀입니다. 그림은 모두 `stage.js` 한 파일(80줄)에 있고, 그 안에 무엇을 바꾸면 되는지 적혀 있습니다.

```bash
node tools/new-stage.js
node tools/new-stage.js satie-gym1 my-garden
```

첫 줄은 무대를 붙일 수 있는 곡을 보여 줍니다. 둘째 줄은 〈짐노페디 1번〉에 `my-garden`이라는 무대를 붙입니다. 앱을 새로고침하고 그 곡을 열면 **스페셜 무대** 단추가 생깁니다. 이제 `public/special-my-garden.js`를 고치면 됩니다.

직접 고치지 않아도 됩니다. AI 에이전트에게 이렇게 말해 보세요.

> `public/special-my-garden.js`의 무대를 밤의 호수로 바꿔 줘. 악기마다 물 위의 등불 하나로 하고, 울리면 밝아지면서 물결이 퍼지게 해 줘. 파일 맨 위의 지킬 것 세 가지를 지켜 줘.

- 무대의 코드는 이 앱의 코드와 같은 [MIT](../../LICENSE)입니다. 만든 무대는 여러분의 것입니다.
- 정교한 예는 `specials/mountain-king/stage.js`에 있습니다.
- 화면 전체를 1초에 세 번 넘게 번쩍이지 마세요. 빛에 예민한 사람에게 발작을 일으킬 수 있습니다.

## English

A frame for making your own stage for one piece. All the drawing is in one file, `stage.js` (80 lines), with notes on what to change.

```bash
node tools/new-stage.js
node tools/new-stage.js satie-gym1 my-garden
```

The first line lists the pieces you can use. The second puts a stage called `my-garden` on Gymnopédie No. 1. Reload the app and open that piece: a **Special stage** button appears. Now edit `public/special-my-garden.js`.

You do not have to edit it yourself. Try telling an AI agent:

> Turn the stage in `public/special-my-garden.js` into a lake at night. Make each instrument a lantern on the water that brightens and sends out ripples when it plays. Follow the three rules at the top of the file.

- Stage code is under [MIT](../../LICENSE), like the rest of the app. The stage you make is yours.
- For an elaborate example, see `specials/mountain-king/stage.js`.
- Never flash the whole screen more than three times a second. It can cause seizures in people sensitive to light.
