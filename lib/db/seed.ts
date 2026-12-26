import { ObjectId, type MongoClient, type Db, type ClientSession } from "mongodb";
import { projects, services, studio } from "../../data/studio";
import { collection } from "./collections";
import { budgetPackageSchema, categorySchema, projectSchema, serviceSchema, settingsSchema, testimonialSchema } from "./schemas";

export function assertDemoSeedTarget(databaseName: string, enabled: boolean) {
  if (!enabled || !/_(demo|test)$/.test(databaseName)) {
    throw new Error("Demo seeding requires FORMA_DEMO_SEED=true and a database name ending in _demo or _test.");
  }
}

function fixtureId(group: number, index: number) {
  return new ObjectId(`669f26276ccfd943${(group * 100 + index).toString(16).padStart(8, "0")}`);
}

export async function seedDemo(client: MongoClient, db: Db, enabled: boolean) {
  assertDemoSeedTarget(db.databaseName, enabled);
  const now = new Date();
  const timestamps = { createdAt: now, updatedAt: now };
  const categorySlugs = ["residential", "contemporary", "retreat", "commercial"];
  const serviceSlugs = ["residential-interior-design", "commercial-interior-design", "space-planning-renovation", "furniture-material-selection", "design-consultation"];

  async function seedContent(session: ClientSession) {
    const upsert = { session, upsert: true };

    const projectIds = new Map<string, ObjectId>();
    for (const [index, project] of projects.entries()) {
      const categoryId = fixtureId(1, index);
      const category = categorySchema.parse({
        ...timestamps, name: project.category, slug: categorySlugs[index], displayOrder: index,
      });
      const categoryRecord = await collection(db, "projectCategories").findOneAndUpdate(
        { $or: [{ _id: categoryId }, { slug: category.slug }] },
        { $setOnInsert: { ...category, _id: categoryId } }, { ...upsert, returnDocument: "after" },
      );
      if (!categoryRecord) throw new Error("Missing seeded category.");

      const record = projectSchema.parse({
        ...timestamps, title: project.name, slug: project.slug,
        shortDescription: project.description, detailedDescription: project.description,
        categoryId: categoryRecord._id, propertyType: project.slug === "atelier" ? "Commercial" : "Residential",
        cover: { localPath: `/images/${project.image}.webp`, alt: project.alt },
        status: "published", publishedAt: now, featured: index === 0, displayOrder: index, isDemo: true,
      });
      const projectId = fixtureId(2, index);
      const projectRecord = await collection(db, "projects").findOneAndUpdate(
        { $or: [{ _id: projectId }, { slug: record.slug }] },
        { $setOnInsert: { ...record, _id: projectId } }, { ...upsert, returnDocument: "after" },
      );
      if (!projectRecord) throw new Error("Missing seeded project.");
      projectIds.set(record.slug, projectRecord._id);
    }

    for (const [index, service] of services.entries()) {
      const record = serviceSchema.parse({
        ...timestamps, slug: serviceSlugs[index], name: service.title, shortDescription: service.description,
        detailedDescription: service.description, image: { localPath: `/images/${service.image}.webp`, alt: service.alt },
        active: true, displayOrder: index,
      });
      const serviceId = fixtureId(3, index);
      await collection(db, "services").updateOne(
        { $or: [{ _id: serviceId }, { slug: record.slug }] },
        { $setOnInsert: { ...record, _id: serviceId } }, upsert,
      );
    }

    const packages = [
      { name: "Essential", slug: "essential", ratePerSqFt: 1500, minimumCost: 200000 },
      { name: "Premium", slug: "premium", ratePerSqFt: 2500, minimumCost: 350000 },
      { name: "Luxury", slug: "luxury", ratePerSqFt: 4000, minimumCost: 600000 },
    ];
    for (const [index, item] of packages.entries()) {
      const record = budgetPackageSchema.parse({
        ...timestamps, ...item, description: "Fictional package pricing for demonstration.",
        lowerBps: 9000, upperBps: 11500,
        scopeOptions: [{ key: "design", label: "Interior design", multiplierBps: 10000 }],
        inclusions: ["Design planning"], displayOrder: index, active: true, isDemo: true,
      });
      const packageId = fixtureId(4, index);
      await collection(db, "budgetPackages").updateOne(
        { $or: [{ _id: packageId }, { slug: record.slug }] },
        { $setOnInsert: { ...record, _id: packageId } }, upsert,
      );
    }

    const ivory = projectIds.get("ivory");
    const stillwood = projectIds.get("stillwood");
    if (!ivory || !stillwood) throw new Error("Missing portfolio defaults.");

    const testimonial = testimonialSchema.parse({
      ...timestamps, displayName: "Fictional demo client", content: "This sample illustrates how client feedback appears.",
      isDemo: true, published: false, projectId: ivory,
    });
    await collection(db, "testimonials").updateOne(
      { _id: fixtureId(5, 0) }, { $setOnInsert: testimonial }, upsert,
    );

    const settings = settingsSchema.parse({
      ...timestamps, _id: "studio", name: studio.name, description: studio.intro,
      consultationTypes: [
        { key: "online", label: "Online consultation", active: true, durationMinutes: 30 },
        { key: "studio-visit", label: "Studio visit", active: true, durationMinutes: 60 },
        { key: "site-visit", label: "Site visit", active: true, durationMinutes: 60 },
      ],
      editorial: {
        spotlightProjectId: stillwood,
        beforeAfter: {
          projectId: ivory,
          before: { localPath: "/images/ivory-before.webp", alt: "Vacant concept room before renovation" },
          after: { localPath: "/images/ivory.webp", alt: "Furnished Ivory Residence concept" },
        },
      },
    });
    await collection(db, "businessSettings").updateOne({ _id: settings._id }, { $setOnInsert: settings }, upsert);
  }

  await client.withSession((session) => session.withTransaction(() => seedContent(session)));
}
