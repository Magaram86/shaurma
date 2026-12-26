"use strict";

const menuCategories = [
  {
    id: "shawarma",
    name: "Шаурма",
    dishes: [
      {
        id: "classic",
        name: "Классика с курицей",
        description: "Курица с гриля, капуста, огурец, томат, лук и чесночный соус.",
        portion: "360 г",
        price: 290,
        large: { portion: "520 г", price: 395 },
        image: "assets/menu-shawarma.jpg"
      },
      {
        id: "cheese",
        name: "Сырная",
        description: "Курица с гриля, чеддер, капуста, огурец, томат, лук и сырный соус.",
        portion: "380 г",
        price: 330,
        large: { portion: "545 г", price: 439 },
        image: "assets/dish-cheese.jpg"
      },
      {
        id: "spicy",
        name: "Острая с халапеньо",
        description: "Курица с гриля, красная капуста, сладкий перец, лук, халапеньо и соус чили.",
        portion: "370 г",
        price: 320,
        large: { portion: "530 г", price: 425 },
        image: "assets/dish-spicy.jpg",
        photoMotion: "grill"
      },
      {
        id: "barbecue",
        name: "Говядина BBQ",
        description: "Говядина с гриля, капуста, маринованный огурец, красный лук и соус барбекю.",
        portion: "390 г",
        price: 365,
        large: { portion: "555 г", price: 485 },
        image: "assets/dish-barbecue.jpg"
      }
    ]
  },
  {
    id: "snacks",
    name: "Закуски",
    dishes: [
      {
        id: "fries",
        name: "Картофель фри",
        description: "Хрустящий картофель с морской солью и чесночным соусом.",
        portion: "130 г",
        price: 165,
        image: "assets/menu-snacks.jpg"
      },
      {
        id: "strips",
        name: "Куриные стрипсы",
        description: "Пять полосок куриного филе в панировке с горчичным соусом.",
        portion: "170 г",
        price: 219,
        image: "assets/dish-strips.jpg"
      }
    ]
  },
  {
    id: "drinks",
    name: "Напитки",
    dishes: [
      {
        id: "lemonade",
        name: "Лимонад с лаймом",
        description: "Лимон, лайм, газированная вода, сахарный сироп и лёд.",
        portion: "350 мл",
        price: 139,
        image: "assets/menu-drinks.jpg",
        photoMotion: "fizz"
      },
      {
        id: "mors",
        name: "Ягодный морс",
        description: "Клюква, чёрная смородина, вода и сахар.",
        portion: "330 мл",
        price: 125,
        image: "assets/dish-mors.jpg"
      },
      {
        id: "peach-tea",
        name: "Холодный чай с персиком",
        description: "Чёрный чай, персик, сахарный сироп и лёд.",
        portion: "350 мл",
        price: 135,
        image: "assets/drink-peach-tea.jpg"
      },
      {
        id: "apple-juice",
        name: "Яблочный сок",
        description: "Осветлённый яблочный сок без добавленного сахара.",
        portion: "250 мл",
        price: 115,
        image: "assets/drink-apple-juice.jpg"
      },
      {
        id: "sparkling-water",
        name: "Вода с газом",
        description: "Питьевая газированная вода.",
        portion: "330 мл",
        price: 75,
        image: "assets/drink-sparkling-water.jpg"
      }
    ],
    groups: [
      {
        id: "cocktails",
        name: "Безалкогольные коктейли",
        dishes: [
          {
            id: "strawberry-shake",
            name: "Клубничный милкшейк",
            description: "Молоко, ванильное мороженое и клубника.",
            portion: "350 мл",
            price: 219,
            image: "assets/drink-strawberry-shake.jpg"
          },
          {
            id: "mango-passionfruit",
            name: "Манго и маракуйя",
            description: "Пюре манго, маракуйя, апельсиновый сок и лёд.",
            portion: "350 мл",
            price: 209,
            image: "assets/drink-mango-passionfruit.jpg"
          },
          {
            id: "mint-mojito",
            name: "Мохито с мятой",
            description: "Свежая мята, лайм, газированная вода, сахарный сироп и лёд.",
            portion: "350 мл",
            price: 189,
            image: "assets/drink-mint-mojito.jpg",
            photoMotion: "fizz"
          }
        ]
      }
    ]
  }
];

const shawarmaOptions = [
  { id: "cheese", name: "Сыр", price: 45 },
  { id: "hot-sauce", name: "Острый соус", price: 35 },
  { id: "double-meat", name: "Двойное мясо", price: 95 },
  { id: "no-onion", name: "Без лука", price: 0 }
];

const shawarmaSizes = [
  { id: "standard", name: "Стандартная" },
  { id: "large", name: "Большая" }
];

const shawarmaBuilder = {
  id: "custom-shawarma",
  name: "Шаурма по-своему",
  description: "Выберите размер, начинку, овощи и соус. Всё завернём в поджаренный лаваш.",
  portion: "≈ 360 г",
  price: 305,
  large: { portion: "≈ 520 г", price: 415 },
  image: "assets/shawarma-builder.jpg",
  recipeGroups: [
    {
      id: "filling",
      name: "Начинка",
      choices: [
        { id: "grilled-chicken", name: "Курица с гриля", price: 0, selected: true },
        { id: "grilled-beef", name: "Говядина с гриля", price: 65 },
        { id: "falafel", name: "Фалафель", price: 25 }
      ]
    },
    {
      id: "vegetables",
      name: "Овощи",
      multiple: true,
      emptyLabel: "Без овощей",
      choices: [
        { id: "cabbage", name: "Капуста", price: 0, selected: true },
        { id: "tomato", name: "Томат", price: 0, selected: true },
        { id: "cucumber", name: "Огурец", price: 0 },
        { id: "red-onion", name: "Красный лук", price: 0 },
        { id: "jalapeno", name: "Халапеньо", price: 0 }
      ]
    },
    {
      id: "sauce",
      name: "Соус",
      choices: [
        { id: "garlic-sauce", name: "Чесночный", price: 0, selected: true },
        { id: "cheese-sauce", name: "Сырный", price: 0 },
        { id: "bbq-sauce", name: "Барбекю", price: 0 },
        { id: "no-sauce", name: "Без соуса", price: 0 }
      ]
    }
  ]
};
