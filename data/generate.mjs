// Builds data/menu.json: 6 cities x 3 restaurants of realistic Indian menus.
// Replace menu.json with the hackathon dataset and adjust `mapDataset()` in apps/api/src/seed.ts.
import { writeFileSync } from 'node:fs';

// d(name, description, veg, spice 0-3, allergens (null = unknown), price in rupees, prep minutes, tags)
const d = (name, description, veg, spice, allergens, price, prep, tags = []) =>
  ({ name, description, veg, spice, allergens, price, prep, tags });

const MENUS = {
  north: [
    d('Paneer Butter Masala', 'Cottage cheese in a creamy tomato gravy', true, 1, ['dairy'], 260, 18, ['curry']),
    d('Dal Makhani', 'Black lentils slow cooked overnight with butter', true, 1, ['dairy'], 220, 15, ['curry']),
    d('Kadhai Paneer', 'Paneer with crushed coriander, capsicum and whole red chilli', true, 2, ['dairy'], 270, 18, ['curry', 'spicy']),
    d('Chole Bhature', 'Spicy chickpeas with two fried breads', true, 2, ['gluten'], 180, 15, ['spicy']),
    d('Rajma Chawal', 'Kidney bean curry with steamed rice', true, 1, [], 170, 12, ['comfort']),
    d('Butter Chicken', 'Tandoori chicken in a buttery tomato sauce', false, 1, ['dairy'], 340, 20, ['curry']),
    d('Chicken Tikka', 'Yoghurt marinated chicken grilled in the tandoor', false, 2, ['dairy'], 300, 20, ['tandoor', 'spicy']),
    d('Mutton Rogan Josh', 'Kashmiri style mutton curry', false, 3, ['dairy'], 420, 30, ['curry', 'spicy']),
    d('Garlic Naan', 'Tandoor baked bread with garlic', true, 0, ['gluten', 'dairy'], 60, 8, ['bread']),
    d('Mango Lassi', 'Thick sweet yoghurt drink', true, 0, ['dairy'], 100, 4, ['drink']),
  ],
  south: [
    d('Masala Dosa', 'Crisp rice crepe with spiced potato', true, 1, [], 130, 12, ['breakfast']),
    d('Idli Sambar', 'Steamed rice cakes with lentil stew', true, 0, [], 100, 10, ['breakfast', 'light']),
    d('Medu Vada', 'Fried lentil doughnuts', true, 1, [], 90, 10, ['snack']),
    d('Peanut Chutney Uttapam', 'Thick pancake served with groundnut chutney', true, 1, ['peanut'], 140, 12, ['breakfast']),
    d('Andhra Veg Meals', 'Fiery rice meal with gongura pickle and peanut podi', true, 3, ['peanut'], 210, 15, ['spicy', 'meal']),
    d('Chettinad Chicken', 'Pepper heavy chicken roast with fresh ground masala', false, 3, [], 320, 22, ['spicy']),
    d('Egg Curry', 'Boiled eggs in onion tomato gravy', false, 2, ['egg'], 200, 15, ['curry']),
    d('Curd Rice', 'Cooling yoghurt rice with tempering', true, 0, ['dairy'], 110, 8, ['comfort', 'light']),
    d('Filter Coffee', 'South Indian decoction coffee with milk', true, 0, ['dairy'], 50, 4, ['drink']),
  ],
  street: [
    d('Pav Bhaji', 'Mashed vegetable curry with buttered buns', true, 2, ['gluten', 'dairy'], 150, 12, ['street']),
    d('Vada Pav', 'Potato fritter in a bun with garlic chutney', true, 2, ['gluten', 'peanut'], 60, 8, ['street', 'spicy']),
    d('Sev Puri', 'Crisp puris with chutneys and sev', true, 2, ['gluten', 'peanut'], 90, 8, ['street']),
    d('Dahi Puri', 'Puris filled with yoghurt and sweet chutney', true, 1, ['gluten', 'dairy'], 100, 8, ['street']),
    d('Misal Pav', 'Sprouted moth bean curry topped with farsan', true, 3, ['gluten', 'peanut'], 140, 12, ['spicy']),
    d('Paneer Kathi Roll', 'Grilled paneer wrapped in a flaky paratha', true, 2, ['gluten', 'dairy'], 150, 12, ['roll']),
    d('Chicken Kathi Roll', 'Egg paratha roll with chicken tikka', false, 2, ['gluten', 'egg'], 170, 12, ['roll']),
    d('Masala Chai', 'Ginger and cardamom tea', true, 0, ['dairy'], 40, 5, ['drink']),
  ],
  chinese: [
    d('Veg Hakka Noodles', 'Wok tossed noodles with crunchy vegetables', true, 1, ['gluten', 'soy'], 170, 14, ['noodles']),
    d('Chilli Paneer', 'Paneer in a hot garlic chilli sauce', true, 3, ['dairy', 'soy'], 240, 16, ['spicy']),
    d('Schezwan Fried Rice', 'Fried rice with fiery schezwan sauce', true, 3, ['soy', 'sesame'], 190, 14, ['spicy', 'rice']),
    d('Kung Pao Veg', 'Vegetables with roasted peanuts and dried chilli', true, 2, ['peanut', 'soy'], 230, 15, ['spicy']),
    d('Chicken Manchurian', 'Fried chicken balls in soy garlic sauce', false, 2, ['soy', 'gluten'], 260, 18, ['dry']),
    d('Honey Chilli Potato', 'Crispy potato in sticky honey chilli glaze', true, 2, ['soy', 'sesame'], 180, 14, ['snack']),
    d('Burnt Garlic Rice', 'Rice with charred garlic and spring onion', true, 1, ['soy'], 160, 12, ['rice']),
    d('Veg Manchow Soup', 'Thick spicy soup topped with fried noodles', true, 2, ['soy', 'gluten'], 120, 10, ['soup']),
  ],
  biryani: [
    d('Veg Dum Biryani', 'Basmati layered with vegetables and saffron', true, 2, ['dairy'], 220, 22, ['biryani']),
    d('Hyderabadi Chicken Biryani', 'Dum cooked chicken biryani with mirchi salan', false, 3, ['dairy'], 320, 28, ['biryani', 'spicy']),
    d('Mutton Biryani', 'Slow cooked mutton with fragrant rice', false, 2, ['dairy'], 400, 32, ['biryani']),
    d('Mirchi ka Salan', 'Green chilli curry with peanut and sesame', true, 3, ['peanut', 'sesame'], 130, 15, ['spicy', 'side']),
    d('Burani Raita', 'Garlic yoghurt dip', true, 0, ['dairy'], 50, 3, ['side']),
    d('Paneer Tikka', 'Charred paneer cubes with mint chutney', true, 2, ['dairy'], 250, 18, ['tandoor']),
    d('Double ka Meetha', 'Fried bread pudding with nuts', true, 0, ['dairy', 'gluten', 'tree_nut'], 110, 8, ['dessert']),
    d('Prawn Masala', 'Coastal style prawns in onion masala', false, 2, ['shellfish'], 380, 22, ['seafood']),
  ],
  thali: [
    d('Gujarati Thali', 'Dal, kadhi, two sabzis, rotli, rice and sweet', true, 1, ['gluten', 'dairy', 'sesame'], 280, 20, ['thali', 'meal']),
    d('Punjabi Thali', 'Paneer, dal, rice, roti, salad and kheer', true, 1, ['gluten', 'dairy'], 300, 20, ['thali', 'meal']),
    d('Aloo Gobi', 'Dry potato and cauliflower with turmeric', true, 1, [], 160, 12, ['dry']),
    d('Dal Tadka', 'Yellow lentils with a garlic tadka', true, 1, [], 150, 12, ['comfort']),
    d('Fish Curry', 'Tangy coconut fish curry', false, 2, ['fish'], 340, 22, ['seafood']),
    d('Kaju Katli', 'Cashew fudge, 6 pieces', true, 0, ['tree_nut', 'dairy'], 180, 3, ['dessert']),
    d('Gulab Jamun', 'Two milk dumplings in syrup', true, 0, ['dairy', 'gluten'], 90, 5, ['dessert']),
    d('Methi Thepla', 'Fenugreek flatbreads with pickle', true, 1, ['gluten'], 120, 8, ['bread']),
  ],
};

const CITIES = {
  Gurugram:  [['Sector 29 Tandoor Co.', 'north', 30], ['Dosa Plaza Cyber Hub', 'south', 28], ['Wok This Way', 'chinese', 35]],
  Bengaluru: [['Koramangala Tiffin Room', 'south', 25], ['Nizam Dum House', 'biryani', 38], ['Chaat Street Indiranagar', 'street', 22]],
  Mumbai:    [['Bandra Chaat Corner', 'street', 24], ['Thali Ghar Dadar', 'thali', 30], ['Mainland Wok Andheri', 'chinese', 33]],
  Delhi:     [['Karol Bagh Dhaba', 'north', 32], ['Paratha Gali Express', 'street', 26], ['Biryani Blues CP', 'biryani', 40]],
  Hyderabad: [['Paradise Style Biryani', 'biryani', 35], ['Andhra Mess Banjara', 'south', 28], ['Tandoori Nights', 'north', 34]],
  Pune:      [['Misal House Kothrud', 'street', 22], ['Sattvik Thali Pune', 'thali', 27], ['Dragon Bowl FC Road', 'chinese', 31]],
};

// Tiny seeded RNG so the generated file is stable between runs.
let s = 42;
const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);

const restaurants = [];
let rid = 1;
for (const [city, list] of Object.entries(CITIES)) {
  for (const [name, menuKey, delivery] of list) {
    const id = `R${rid++}`;
    const items = MENUS[menuKey].map((m, i) => ({
      id: `${id}-I${i + 1}`,
      name: m.name,
      description: m.description,
      price: Math.round((m.price * (0.92 + rnd() * 0.2)) / 5) * 5,
      veg: m.veg,
      spice: m.spice,
      allergens: m.allergens,
      tags: m.tags,
      prep: m.prep + Math.floor(rnd() * 4),
      available: true,
    }));
    // Edge cases on purpose: one item with missing allergen data, one sold out.
    if (rid % 4 === 0) items[1].allergens = null;
    if (rid % 5 === 0) items[items.length - 1].available = false;
    restaurants.push({
      id, name, city, cuisines: [menuKey === 'north' ? 'North Indian' : menuKey === 'south' ? 'South Indian' : menuKey === 'street' ? 'Street Food' : menuKey === 'chinese' ? 'Indo-Chinese' : menuKey === 'biryani' ? 'Biryani' : 'Thali'],
      rating: Math.round((3.8 + rnd() * 1.1) * 10) / 10,
      delivery_min: 8 + Math.floor(rnd() * 10) + (delivery > 33 ? 4 : 0), // travel minutes (kitchen prep is added per dish)
      open: true,
      items,
    });
  }
}
writeFileSync(new URL('./menu.json', import.meta.url), JSON.stringify({ restaurants }, null, 1));
console.log(`restaurants=${restaurants.length} items=${restaurants.reduce((a, r) => a + r.items.length, 0)}`);
