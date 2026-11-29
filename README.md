# snow-village (작업 마을)

Claude Code 옆에 눈 내리는 아이소메트릭 마을 패널을 띄워요. 메인 세션, 서브에이전트, 할 일(TaskCreate·TodoWrite)마다 건물이 하나씩 생기고, 일하는 중인 건물은 창문 불·처마 전구·굴뚝 연기가 켜져요. 건물 위 라벨에 작업 이름과 지금 하는 일(읽는 중·명령 실행 등)이 떠요. 건물 자리는 8곳이고, 꽉 차면 끝난 건물 중 가장 오래된 자리를 새 건물이 써요.

켜기: 세션이 시작되면 저절로 열리고, 닫았다면 `/village`로 다시 열어요. 데스크톱·모바일·VS Code는 그림으로, 터미널은 글자 목록으로 보여요.

## 설치

터미널의 Claude Code 프롬프트에서:

```
/plugin install snow-village --marketplace ksh910800-lgtm/snow-village
```

`Add marketplace?`에는 `y`, 범위는 그대로 Enter를 눌러요.

셸에서:

```
claude plugin install snow-village --marketplace ksh910800-lgtm/snow-village
```

Claude 데스크톱 앱에서(`/plugin`이 안 될 때): 입력창 옆 **+** → **Plugins** → **Add marketplace**에 `ksh910800-lgtm/snow-village` 입력 → **Add plugin**.
