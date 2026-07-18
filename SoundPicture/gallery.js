const worksElement = document.querySelector("#works");
const countElement = document.querySelector("#work-count");
const template = document.querySelector("#work-card");

fetch("./works.json?v=20260719-2", { cache: "no-cache" })
  .then((response) => {
    if (!response.ok) throw new Error("作品一覧を読み込めませんでした。");
    return response.json();
  })
  .then((works) => {
    countElement.textContent = `${works.length}この絵本`;

    for (const work of works) {
      const card = template.content.cloneNode(true);
      const link = card.querySelector("a");
      link.href = work.path;
      if (work.theme) link.classList.add(`work-card--${work.theme}`);
      link.setAttribute("aria-label", `${work.title}であそぶ`);
      card.querySelector(".work-card__image").src = work.thumbnail;
      if (work.theme === "castle-fence") {
        const picture = card.querySelector(".work-card__picture");
        const balls = document.createElement("span");
        balls.className = "work-card__castle-balls";
        for (let row = 0; row < 2; row++) {
          for (let col = 0; col < 12; col++) {
            const ball = document.createElement("span");
            ball.style.setProperty("--row", row);
            ball.style.setProperty("--col", col);
            ball.style.setProperty("--color-index", (col + row * 2) % 7);
            balls.append(ball);
          }
        }
        picture.append(balls);
      }
      card.querySelector(".work-card__number").textContent = work.number;
      card.querySelector(".work-card__title").textContent = work.title;
      card.querySelector(".work-card__description").textContent = work.description;
      worksElement.append(card);
    }
  })
  .catch((error) => {
    worksElement.textContent = error.message;
  });
