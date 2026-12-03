import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(7351042)`;
  const passwordHash = await bcrypt.hash('Demo123!', 10);

  const user = await tx.users.upsert({
    where: { email: 'demo@sm1goal.com' },
    update: {},
    create: {
      email: 'demo@sm1goal.com',
      password_hash: passwordHash,
      full_name: 'Алексей Демо',
      role: 'USER',
      weight_kg: 80,
      height_cm: 180,
      age: 25,
      gender: 'MALE',
      goal: 'MAINTAIN',
      daily_calorie_target: 2800,
      daily_protein_target: 150,
      daily_fat_target: 80,
      daily_carbs_target: 300,
    },
  });

  const productsData = [
    { name: 'Куриная грудка', kcal_per_100g: 165, protein_per_100g: 31, fat_per_100g: 3.6, carbs_per_100g: 0 },
    { name: 'Рис белый варёный', kcal_per_100g: 130, protein_per_100g: 2.7, fat_per_100g: 0.3, carbs_per_100g: 28 },
    { name: 'Гречка варёная', kcal_per_100g: 110, protein_per_100g: 4.2, fat_per_100g: 1.1, carbs_per_100g: 21 },
    { name: 'Яйцо куриное', kcal_per_100g: 155, protein_per_100g: 12.6, fat_per_100g: 10.6, carbs_per_100g: 1.1 },
    { name: 'Творог 5%', kcal_per_100g: 121, protein_per_100g: 17.2, fat_per_100g: 5, carbs_per_100g: 1.8 },
    { name: 'Банан', kcal_per_100g: 89, protein_per_100g: 1.1, fat_per_100g: 0.3, carbs_per_100g: 22.8 },
    { name: 'Овсянка на воде', kcal_per_100g: 88, protein_per_100g: 3, fat_per_100g: 1.7, carbs_per_100g: 15 },
    { name: 'Лосось запечённый', kcal_per_100g: 208, protein_per_100g: 20, fat_per_100g: 13, carbs_per_100g: 0 },
  ];

  const products = [];
  for (const p of productsData) {
    const existing = await tx.food_products.findFirst({ where: { name: p.name } });
    if (existing) {
      products.push(existing);
    } else {
      products.push(await tx.food_products.create({ data: p }));
    }
  }

  const existingWorkouts = await tx.workouts.count({ where: { user_id: user.id } });
  if (existingWorkouts === 0) {
    await tx.workouts.create({
      data: {
        user_id: user.id,
        title: 'Утренняя пробежка в парке',
        type: 'RUNNING',
        duration_minutes: 35,
        calories_burned: 347,
        distance_km: 5.4,
        source: 'STRAVA',
        workout_date: new Date(Date.now() - 86400000),
      },
    });

    await tx.workouts.create({
      data: {
        user_id: user.id,
        title: 'День ног и спины',
        type: 'STRENGTH',
        duration_minutes: 60,
        calories_burned: 420,
        source: 'HEVY',
        workout_date: new Date(Date.now() - 172800000),
        workout_exercises: {
          create: [
            { exercise_name: 'Приседания со штангой', sets: 4, reps: 10, weight_kg: 80 },
            { exercise_name: 'Жим ногами', sets: 3, reps: 12, weight_kg: 120 },
            { exercise_name: 'Тяга штанги в наклоне', sets: 4, reps: 10, weight_kg: 60 },
            { exercise_name: 'Подтягивания', sets: 3, reps: 8, weight_kg: 0 },
          ],
        },
      },
    });

    await tx.workouts.create({
      data: {
        user_id: user.id,
        title: 'HIIT кардио сессия',
        type: 'CARDIO',
        duration_minutes: 25,
        calories_burned: 280,
        workout_date: new Date(),
      },
    });
  }

  const existingMeals = await tx.meals.count({ where: { user_id: user.id } });
  if (existingMeals === 0) {
    const chicken = products[0];
    const rice = products[1];
    const cottage = products[4];
    const banana = products[5];
    const oatmeal = products[6];

    await tx.meals.createMany({
      data: [
        { user_id: user.id, product_id: oatmeal.id, grams: 250, meal_type: 'Завтрак', consumed_at: new Date() },
        { user_id: user.id, product_id: banana.id, grams: 120, meal_type: 'Завтрак', consumed_at: new Date() },
        { user_id: user.id, product_id: chicken.id, grams: 200, meal_type: 'Обед', consumed_at: new Date() },
        { user_id: user.id, product_id: rice.id, grams: 150, meal_type: 'Обед', consumed_at: new Date() },
        { user_id: user.id, product_id: cottage.id, grams: 200, meal_type: 'Перекус', consumed_at: new Date() },
      ],
    });
  }

  console.log('Seed completed.');
  }, { timeout: 30000 });
}

main()
  .catch((error) => { console.error('Seed failed:', error instanceof Error ? error.name : 'UnknownError'); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
