import db from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const { ItemCategory, CategoryVariant, CategorySize, CategoryStock, PlyThickness, PlySize } = db;

let defaultsEnsured = false;

function toSlug(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function ensureDefaultCategories() {
  if (defaultsEnsured) return;
  let ply = await ItemCategory.findOne({ where: { slug: 'ply' } });
  if (!ply) {
    ply = await ItemCategory.create({
      name: 'Ply',
      gujaratiName: 'પ્લાય',
      slug: 'ply',
      layoutType: 'PLY_TABLE',
      leftColLabel: 'Thickness & S.F. Bhav',
      rightColLabel: 'Size (Feet)',
    });

    // Preserve any existing PlyThickness / PlySize rows into the generic Ply category
    const [oldThicknesses, oldSizes] = await Promise.all([
      PlyThickness.findAll({ order: [['id', 'ASC']] }),
      PlySize.findAll({ order: [['id', 'ASC']] }),
    ]);

    if (oldThicknesses.length > 0) {
      await CategoryVariant.bulkCreate(
        oldThicknesses.map((t) => ({
          categoryId: ply.id,
          name: t.name,
          rate: t.ratePerSqFt,
          rateUnit: 'sf',
        }))
      );
    }

    if (oldSizes.length > 0) {
      await CategorySize.bulkCreate(
        oldSizes.map((s) => ({
          categoryId: ply.id,
          label: s.label,
          lengthFt: s.lengthFt,
          widthFt: s.widthFt,
          sqFt: s.sqFt,
        }))
      );
    }
  } else if (!ply.gujaratiName) {
    ply.gujaratiName = 'પ્લાય';
    await ply.save();
  }

  let blockBoard = await ItemCategory.findOne({ where: { slug: 'block-board' } });
  if (!blockBoard) {
    blockBoard = await ItemCategory.create({
      name: 'Black Board',
      gujaratiName: 'બ્લેક બોર્ડ',
      slug: 'block-board',
      layoutType: 'PLY_TABLE',
      leftColLabel: 'Thickness & S.F. Bhav',
      rightColLabel: 'Size (Feet)',
    });

    await CategoryVariant.bulkCreate([
      { categoryId: blockBoard.id, name: '19 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: blockBoard.id, name: '25 mm', rate: 0, rateUnit: 'sf' },
    ]);

    const defaultBoardSizes = [
      [8, 4],
      [8, 3],
      [7, 4],
      [7, 3],
      [6, 4],
      [6, 3],
    ];
    await CategorySize.bulkCreate(
      defaultBoardSizes.map(([l, w]) => ({
        categoryId: blockBoard.id,
        label: `${l} × ${w} ft`,
        lengthFt: l,
        widthFt: w,
        sqFt: l * w,
      }))
    );
  }

  let flushDoor = await ItemCategory.findOne({ where: { slug: 'flush-door' } });
  if (!flushDoor) {
    flushDoor = await ItemCategory.create({
      name: 'Flush Door',
      gujaratiName: 'ફ્લશ ડોર',
      slug: 'flush-door',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'in',
      leftColLabel: 'Thickness & S.F. Bhav',
      rightColLabel: 'Size (Inch)',
    });

    await CategoryVariant.bulkCreate([
      { categoryId: flushDoor.id, name: '25 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: flushDoor.id, name: '30 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: flushDoor.id, name: '35 mm', rate: 0, rateUnit: 'sf' },
    ]);

    const doorWidths = [24, 27, 33, 36, 39, 42, 48];
    const doorHeights = [72, 75, 78, 81, 84];
    const defaultDoorSizes = [];
    for (const w of doorWidths) {
      for (const h of doorHeights) {
        defaultDoorSizes.push([w, h]);
      }
    }
    await CategorySize.bulkCreate(
      defaultDoorSizes.map(([l, w]) => ({
        categoryId: flushDoor.id,
        label: `${l} × ${w} in`,
        lengthFt: l,
        widthFt: w,
        sqFt: Number(((l * w) / 144).toFixed(2)),
      }))
    );
  }

  let offWhiteLaminate = await ItemCategory.findOne({ where: { slug: 'off-white-laminate' } });
  if (!offWhiteLaminate) {
    offWhiteLaminate = await ItemCategory.create({
      name: 'Off White Laminate',
      gujaratiName: 'ઓફ વ્હાઇટ લેમીનેટ',
      slug: 'off-white-laminate',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'ft',
      leftColLabel: 'Thickness & Pis Bhav',
      rightColLabel: 'Size (Feet)',
    });

    await CategoryVariant.bulkCreate([
      { categoryId: offWhiteLaminate.id, name: '7×2', rate: 0, rateUnit: 'pis' },
      { categoryId: offWhiteLaminate.id, name: '8×2', rate: 0, rateUnit: 'pis' },
      { categoryId: offWhiteLaminate.id, name: '9×2', rate: 0, rateUnit: 'pis' },
      { categoryId: offWhiteLaminate.id, name: '1 mm', rate: 0, rateUnit: 'pis' },
    ]);

    await CategorySize.create({
      categoryId: offWhiteLaminate.id,
      label: '8 × 4 ft',
      lengthFt: 8,
      widthFt: 4,
      sqFt: 32,
    });
  }

  let colorLaminate = await ItemCategory.findOne({ where: { slug: 'color-laminate' } });
  if (!colorLaminate) {
    colorLaminate = await ItemCategory.create({
      name: 'Color Laminate',
      gujaratiName: 'કલર લેમીનેટ',
      slug: 'color-laminate',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'ft',
      leftColLabel: 'Thickness & Pis Bhav',
      rightColLabel: 'Size (Feet)',
    });

    await CategoryVariant.bulkCreate([
      { categoryId: colorLaminate.id, name: '7×2', rate: 0, rateUnit: 'pis' },
      { categoryId: colorLaminate.id, name: '8×2', rate: 0, rateUnit: 'pis' },
      { categoryId: colorLaminate.id, name: '9×2', rate: 0, rateUnit: 'pis' },
      { categoryId: colorLaminate.id, name: '1 mm', rate: 0, rateUnit: 'pis' },
    ]);

    await CategorySize.create({
      categoryId: colorLaminate.id,
      label: '8 × 4 ft',
      lengthFt: 8,
      widthFt: 4,
      sqFt: 32,
    });
  }

  let mdf = await ItemCategory.findOne({ where: { slug: 'mdf-hdmr' } });
  if (!mdf) {
    mdf = await ItemCategory.create({
      name: 'MDF',
      gujaratiName: 'HDMR',
      slug: 'mdf-hdmr',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'ft',
      leftColLabel: 'Thickness & S.F. Bhav',
      rightColLabel: 'Size (Feet)',
    });

    await CategoryVariant.bulkCreate([
      { categoryId: mdf.id, name: '3 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: mdf.id, name: '5.5 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: mdf.id, name: '7.5 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: mdf.id, name: '11 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: mdf.id, name: '17 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: mdf.id, name: '18 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: mdf.id, name: '25 mm', rate: 0, rateUnit: 'sf' },
    ]);

    await CategorySize.create({
      categoryId: mdf.id,
      label: '8 × 4 ft',
      lengthFt: 8,
      widthFt: 4,
      sqFt: 32,
    });
  }

  let mdfExterior = await ItemCategory.findOne({ where: { slug: 'mdf-exterior' } });
  if (!mdfExterior) {
    mdfExterior = await ItemCategory.create({
      name: 'MDF',
      gujaratiName: 'EXTERIOR',
      slug: 'mdf-exterior',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'ft',
      leftColLabel: 'Thickness & S.F. Bhav',
      rightColLabel: 'Size (Feet)',
    });

    const exteriorThicknesses = [
      '3.5 mm',
      '5.5 mm',
      '7 mm',
      '7.5 mm',
      '9 mm',
      '11 mm',
      '12 mm',
      '16 mm',
      '17 mm',
      '18 mm',
      '25 mm',
    ];
    await CategoryVariant.bulkCreate(
      exteriorThicknesses.map((name) => ({
        categoryId: mdfExterior.id,
        name,
        rate: 0,
        rateUnit: 'sf',
      }))
    );

    await CategorySize.create({
      categoryId: mdfExterior.id,
      label: '8 × 4 ft',
      lengthFt: 8,
      widthFt: 4,
      sqFt: 32,
    });
  }

  let biddingPatti = await ItemCategory.findOne({ where: { slug: 'bidding-patti' } });
  if (!biddingPatti) {
    biddingPatti = await ItemCategory.create({
      name: 'Bidding Patti',
      gujaratiName: 'બીડીંગ પટ્ટી',
      slug: 'bidding-patti',
      layoutType: 'BIDDING_PATTI',
      sizeUnit: 'ft',
      leftColLabel: 'Size',
      rightColLabel: 'Bhav (/ft)',
    });

    const pattiSizes = ['2×0||', '1.5×0||', '1×0||', '1.5×0|', '1.25×0|', '1×0|'];
    await CategoryVariant.bulkCreate(
      pattiSizes.map((name) => ({
        categoryId: biddingPatti.id,
        name,
        rate: 0,
        rateUnit: 'ft',
        feetPerPiece: 0,
      }))
    );
  }

  let wpcSheet = await ItemCategory.findOne({ where: { slug: 'wpc-sheet' } });
  if (!wpcSheet) {
    wpcSheet = await ItemCategory.create({
      name: 'WPC Sheet',
      slug: 'wpc-sheet',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'ft',
      leftColLabel: 'Thickness & S.F. Bhav',
      rightColLabel: 'Size (Feet)',
    });

    await CategoryVariant.bulkCreate([
      { categoryId: wpcSheet.id, name: '6 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: wpcSheet.id, name: '9 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: wpcSheet.id, name: '12 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: wpcSheet.id, name: '18 mm', rate: 0, rateUnit: 'sf' },
    ]);

    await CategorySize.create({
      categoryId: wpcSheet.id,
      label: '8 × 4 ft',
      lengthFt: 8,
      widthFt: 4,
      sqFt: 32,
    });
  }

  let wpcDoor = await ItemCategory.findOne({ where: { slug: 'wpc-door' } });
  if (!wpcDoor) {
    wpcDoor = await ItemCategory.create({
      name: 'WPC Door',
      slug: 'wpc-door',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'in',
      leftColLabel: 'Thickness & S.F. Bhav',
      rightColLabel: 'Size (Inch)',
    });

    await CategoryVariant.bulkCreate([
      { categoryId: wpcDoor.id, name: '18 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: wpcDoor.id, name: '24 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: wpcDoor.id, name: '25 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: wpcDoor.id, name: '28 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: wpcDoor.id, name: '30 mm', rate: 0, rateUnit: 'sf' },
    ]);
  }

  let cementSheet = await ItemCategory.findOne({ where: { slug: 'cement-sheet' } });
  if (!cementSheet) {
    cementSheet = await ItemCategory.create({
      name: 'Cement Sheet',
      gujaratiName: 'સીમેન્ટ Sheet',
      slug: 'cement-sheet',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'ft',
      leftColLabel: 'Thickness & S.F. Bhav',
      rightColLabel: 'Size (Feet)',
    });

    await CategoryVariant.bulkCreate([
      { categoryId: cementSheet.id, name: '18 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: cementSheet.id, name: '16 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: cementSheet.id, name: '12 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: cementSheet.id, name: '10 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: cementSheet.id, name: '6 mm', rate: 0, rateUnit: 'sf' },
    ]);

    await CategorySize.create({
      categoryId: cementSheet.id,
      label: '8 × 4 ft',
      lengthFt: 8,
      widthFt: 4,
      sqFt: 32,
    });
  }

  let cementSheetDoor = await ItemCategory.findOne({ where: { slug: 'cement-sheet-door' } });
  if (!cementSheetDoor) {
    cementSheetDoor = await ItemCategory.create({
      name: 'Cement Sheet Door',
      gujaratiName: 'સીમેન્ટ Sheet Door',
      slug: 'cement-sheet-door',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'in',
      leftColLabel: 'Thickness & Pis Bhav',
      rightColLabel: 'Size (Inch)',
    });

    await CategoryVariant.create({
      categoryId: cementSheetDoor.id,
      name: '26 mm',
      rate: 0,
      rateUnit: 'pis',
    });

    const csdSizes = [
      [48, 78],
      [37, 78],
      [31, 78],
      [25, 78],
    ];
    await CategorySize.bulkCreate(
      csdSizes.map(([l, w]) => ({
        categoryId: cementSheetDoor.id,
        label: `${l} × ${w} in`,
        lengthFt: l,
        widthFt: w,
        sqFt: Number(((l * w) / 144).toFixed(2)),
      }))
    );
  }

  let cementSheetWooden = await ItemCategory.findOne({
    where: { slug: 'cement-sheet-wooden' },
  });
  if (!cementSheetWooden) {
    cementSheetWooden = await ItemCategory.create({
      name: 'Cement Sheet Wooden',
      gujaratiName: 'સીમેન્ટ Sheet Wooden',
      slug: 'cement-sheet-wooden',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'ft',
      leftColLabel: 'Thickness & S.F. Bhav',
      rightColLabel: 'Size (Feet)',
    });

    await CategoryVariant.create({
      categoryId: cementSheetWooden.id,
      name: '27 mm',
      rate: 0,
      rateUnit: 'sf',
    });

    await CategorySize.bulkCreate([
      { categoryId: cementSheetWooden.id, label: '8 × 4 ft', lengthFt: 8, widthFt: 4, sqFt: 32 },
      {
        categoryId: cementSheetWooden.id,
        label: '4 × 6.5 ft',
        lengthFt: 4,
        widthFt: 6.5,
        sqFt: 26,
      },
    ]);
  }

  let laminateDoor = await ItemCategory.findOne({ where: { slug: 'laminate-door' } });
  if (!laminateDoor) {
    laminateDoor = await ItemCategory.create({
      name: 'Laminate Door',
      gujaratiName: 'લેમીનેટ Door',
      slug: 'laminate-door',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'in',
      leftColLabel: 'Thickness & S.F. Bhav',
      rightColLabel: 'Size (Inch)',
    });

    await CategoryVariant.bulkCreate([
      { categoryId: laminateDoor.id, name: '30 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: laminateDoor.id, name: '35 mm', rate: 0, rateUnit: 'sf' },
    ]);
  }

  let laminationDoor = await ItemCategory.findOne({ where: { slug: 'lamination-door' } });
  if (!laminationDoor) {
    laminationDoor = await ItemCategory.create({
      name: 'Lamination Door',
      gujaratiName: 'લેમીનેશન Door',
      slug: 'lamination-door',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'in',
      leftColLabel: 'Thickness & S.F. Bhav',
      rightColLabel: 'Size (Inch)',
    });

    await CategoryVariant.bulkCreate([
      { categoryId: laminationDoor.id, name: '30 mm', rate: 0, rateUnit: 'sf' },
      { categoryId: laminationDoor.id, name: '35 mm', rate: 0, rateUnit: 'sf' },
    ]);
  }

  let aluminiumDoor = await ItemCategory.findOne({ where: { slug: 'aluminium-door' } });
  if (!aluminiumDoor) {
    aluminiumDoor = await ItemCategory.create({
      name: 'Aluminium Door',
      gujaratiName: 'એલ્યુમીનીયમ Door',
      slug: 'aluminium-door',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'in',
      leftColLabel: 'Size (Inch) & Pis Bhav',
      rightColLabel: 'Select Size',
    });

    await CategoryVariant.bulkCreate([
      { categoryId: aluminiumDoor.id, name: '30 × 75 in', rate: 0, rateUnit: 'pis' },
      { categoryId: aluminiumDoor.id, name: '27 × 75 in', rate: 0, rateUnit: 'pis' },
      { categoryId: aluminiumDoor.id, name: '25 × 75 in', rate: 0, rateUnit: 'pis' },
    ]);
  }

  let cFiberDoor = await ItemCategory.findOne({ where: { slug: 'c-fiber-door' } });
  if (!cFiberDoor) {
    cFiberDoor = await ItemCategory.create({
      name: 'C. Fiber Door',
      slug: 'c-fiber-door',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'in',
      leftColLabel: 'Size (Inch) & Pis Bhav',
      rightColLabel: 'Select Size',
    });

    await CategoryVariant.bulkCreate([
      { categoryId: cFiberDoor.id, name: '31 × 78 in', rate: 0, rateUnit: 'pis' },
      { categoryId: cFiberDoor.id, name: '25 × 78 in', rate: 0, rateUnit: 'pis' },
    ]);
  }

  let sunmicaRegularDoor = await ItemCategory.findOne({
    where: { slug: 'sunmica-readymade-door-regular' },
  });
  if (!sunmicaRegularDoor) {
    sunmicaRegularDoor = await ItemCategory.create({
      name: 'Sunmica Readymade Door (Regular)',
      gujaratiName: 'સનમાઇકા રેડીમેટ Door (રેગ્યુલર)',
      slug: 'sunmica-readymade-door-regular',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'in',
      leftColLabel: 'Size (Inch) & Pis Bhav',
      rightColLabel: 'Select Size',
    });

    const regularDoorSizes = [
      '48 × 81 in',
      '40 × 81 in',
      '43 × 78 in',
      '37 × 78 in',
      '31 × 78 in',
      '25 × 78 in',
    ];
    await CategoryVariant.bulkCreate(
      regularDoorSizes.map((name) => ({
        categoryId: sunmicaRegularDoor.id,
        name,
        rate: 0,
        rateUnit: 'pis',
      }))
    );
  }

  let aPlusSunmicaDoor = await ItemCategory.findOne({
    where: { slug: 'a-plus-sunmica-readymade-door' },
  });
  if (!aPlusSunmicaDoor) {
    aPlusSunmicaDoor = await ItemCategory.create({
      name: 'A+ Sunmica Readymade Door',
      gujaratiName: 'A+ સનમાઇકા રેડીમેટ Door',
      slug: 'a-plus-sunmica-readymade-door',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'in',
      leftColLabel: 'Size (Inch) & Pis Bhav',
      rightColLabel: 'Select Size',
    });

    const aPlusDoorSizes = [
      '48 × 81 in',
      '40 × 81 in',
      '43 × 78 in',
      '37 × 78 in',
      '31 × 78 in',
      '25 × 78 in',
    ];
    await CategoryVariant.bulkCreate(
      aPlusDoorSizes.map((name) => ({
        categoryId: aPlusSunmicaDoor.id,
        name,
        rate: 0,
        rateUnit: 'pis',
      }))
    );
  }

  const bariSizes = [
    '13 × 43 in',
    '13 × 37 in',
    '13 × 31 in',
    '19 × 31 in',
    '19 × 25 in',
    '13 × 19 in',
  ];

  const bariCategories = [
    {
      name: 'Cement Sheet Bari',
      gujaratiName: 'સીમેન્ટ શીટ બારી',
      slug: 'cement-sheet-bari',
    },
    {
      name: 'PVC Sheet Bari',
      gujaratiName: 'PVC શીટ બારી',
      slug: 'pvc-sheet-bari',
    },
    {
      name: 'Aluminium Sheet Bari',
      gujaratiName: 'એલ્યુમીનીયમ શીટ બારી',
      slug: 'aluminium-sheet-bari',
    },
  ];

  for (const catDef of bariCategories) {
    let existingCat = await ItemCategory.findOne({ where: { slug: catDef.slug } });
    if (!existingCat) {
      existingCat = await ItemCategory.create({
        ...catDef,
        layoutType: 'PLY_TABLE',
        sizeUnit: 'in',
        leftColLabel: 'Size (Inch) & Pis Bhav',
        rightColLabel: 'Select Size',
      });

      await CategoryVariant.bulkCreate(
        bariSizes.map((name) => ({
          categoryId: existingCat.id,
          name,
          rate: 0,
          rateUnit: 'pis',
        }))
      );
    }
  }

  let aluminiumBariFrame = await ItemCategory.findOne({
    where: { slug: 'aluminium-bari-frame' },
  });
  if (!aluminiumBariFrame) {
    aluminiumBariFrame = await ItemCategory.create({
      name: 'Aluminium Bari Grey Frame (Aakho Glass)',
      gujaratiName: 'એલ્યુમીનીયમ બારી ગ્રે ફ્રેમ',
      slug: 'aluminium-bari-frame',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'in',
      leftColLabel: 'Size (Inch) & Pis Bhav',
      rightColLabel: 'Select Size',
    });

    await CategoryVariant.bulkCreate(
      bariSizes.map((name) => ({
        categoryId: aluminiumBariFrame.id,
        name,
        rate: 0,
        rateUnit: 'pis',
      }))
    );
  }

  const mijagraSizes = [
    '75×10×6',
    '75×10×12',
    '75×10×18',
    '75×10×25',
    '75×18×6',
    '75×18×12',
    '75×18×19',
    '75×18×25',
  ];

  const mijagraCategories = [
    {
      name: 'L-Mijagra',
      gujaratiName: 'L-મીજાગરા',
      slug: 'l-mijagra',
    },
    {
      name: 'W-Mijagra',
      gujaratiName: 'W-મીજાગરા',
      slug: 'w-mijagra',
    },
  ];

  for (const catDef of mijagraCategories) {
    let existingCat = await ItemCategory.findOne({ where: { slug: catDef.slug } });
    if (!existingCat) {
      existingCat = await ItemCategory.create({
        ...catDef,
        layoutType: 'PLY_TABLE',
        sizeUnit: 'in',
        leftColLabel: 'Size & Pis Bhav',
        rightColLabel: 'Select Size',
      });

      await CategoryVariant.bulkCreate(
        mijagraSizes.map((name) => ({
          categoryId: existingCat.id,
          name,
          rate: 0,
          rateUnit: 'pis',
        }))
      );
    }
  }

  const extraMijagraCategories = [
    {
      name: 'Dakh Mijagra',
      gujaratiName: 'ડખ મીજાગરા',
      slug: 'cup-mijagra',
      sizes: ['19×25 Full', '19×25 Half', '19×19 Full', '19×19 Half'],
    },
    {
      name: 'Bat Mijagra',
      gujaratiName: 'બટ મીજાગરા',
      slug: 'bat-mijagra',
      sizes: ['4×12', '4×14', '5×12', '5×14', '0||×0|', '0||×0|||', '0|||×0|||', '3×7'],
    },
    {
      name: 'T-Mijagra',
      gujaratiName: 'T-મીજાગરા',
      slug: 't-mijagra',
      sizes: ['6 inch', '4 inch', '3 inch'],
    },
  ];

  for (const catDef of extraMijagraCategories) {
    let existingCat = await ItemCategory.findOne({ where: { slug: catDef.slug } });
    if (!existingCat) {
      existingCat = await ItemCategory.create({
        name: catDef.name,
        gujaratiName: catDef.gujaratiName,
        slug: catDef.slug,
        layoutType: 'PLY_TABLE',
        sizeUnit: 'in',
        leftColLabel: 'Size & Pis Bhav',
        rightColLabel: 'Select Size',
      });

      await CategoryVariant.bulkCreate(
        catDef.sizes.map((name) => ({
          categoryId: existingCat.id,
          name,
          rate: 0,
          rateUnit: 'pis',
        }))
      );
    }
  }

  const screwSizes = [
    '100×10',
    '75×10',
    '60×10',
    '50×10',
    '45×10',
    '38×10',
    '32×10',
    '25×10',
    '19×10',
    '100×8',
    '75×8',
    '60×8',
    '50×8',
    '45×8',
    '38×8',
    '32×8',
    '25×8',
    '19×8',
    '16×6',
    '13×4',
    '38×6',
    '32×6',
    '25×6',
    '19×6',
  ];

  const hardwareCategories = [
    {
      name: 'Bisket Mijagra',
      gujaratiName: 'બીસ્કીટ મીજાગરા',
      slug: 'bisket-mijagra',
      sizes: ['4 inch', '3 inch'],
    },
    {
      name: 'Screw - SS 4 Point',
      gujaratiName: 'સ્ક્રૂ - SS 4 point',
      slug: 'screw-ss-4-point',
      sizes: screwSizes,
    },
    {
      name: 'Screw - MS 4 Point',
      gujaratiName: 'સ્ક્રૂ - MS 4 point',
      slug: 'screw-ms-4-point',
      sizes: screwSizes,
    },
    {
      name: 'Magnet',
      gujaratiName: 'મેગ્નેટ',
      slug: 'magnet',
      sizes: ['5 No.', '3 No.', '2 No.', '1 No.', 'Ball SS Magnet'],
    },
    {
      name: 'Table Chain',
      gujaratiName: 'Table chin.',
      slug: 'table-chain',
      sizes: ['6 inch', '8 inch', '10 inch', '12 inch'],
    },
  ];

  for (const catDef of hardwareCategories) {
    let existingCat = await ItemCategory.findOne({ where: { slug: catDef.slug } });
    if (!existingCat) {
      existingCat = await ItemCategory.create({
        name: catDef.name,
        gujaratiName: catDef.gujaratiName,
        slug: catDef.slug,
        layoutType: 'PLY_TABLE',
        sizeUnit: 'in',
        leftColLabel: 'Size & Pis Bhav',
        rightColLabel: 'Select Size',
      });

      await CategoryVariant.bulkCreate(
        catDef.sizes.map((name) => ({
          categoryId: existingCat.id,
          name,
          rate: 0,
          rateUnit: 'pis',
        }))
      );
    }
  }

  let khili = await ItemCategory.findOne({ where: { slug: 'khili' } });
  if (!khili) {
    khili = await ItemCategory.create({
      name: 'Khili',
      gujaratiName: 'ખીલી',
      slug: 'khili',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'in',
      leftColLabel: 'Name & K.G. Bhav',
      rightColLabel: 'Select Size',
    });

    const khiliSizes = [
      '14×2',
      '14×1|||',
      '14×1||',
      '14×1|',
      '17×1',
      '17×1|',
      '17×0|||',
      '18×1',
      '18×1|',
      '18×0|||',
      '19×0|||',
    ];
    await CategoryVariant.bulkCreate(
      khiliSizes.map((name) => ({
        categoryId: khili.id,
        name,
        rate: 0,
        rateUnit: 'kg',
      }))
    );
  }

  let ssStopper = await ItemCategory.findOne({ where: { slug: 'ss-stopper' } });
  if (!ssStopper) {
    ssStopper = await ItemCategory.create({
      name: 'S.S. Stopper',
      gujaratiName: 'S.S. સ્ટોપર',
      slug: 'ss-stopper',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'in',
      leftColLabel: 'Size & Pis Bhav',
      rightColLabel: 'Select Size',
    });

    const stopperSizes = [
      '8 inch',
      '12 inch',
      '6 inch',
      '3 inch',
      '4 inch',
      'A2 - 3 inch',
      'L - 4 inch',
      'L - 6 inch',
    ];
    await CategoryVariant.bulkCreate(
      stopperSizes.map((name) => ({
        categoryId: ssStopper.id,
        name,
        rate: 0,
        rateUnit: 'pis',
      }))
    );
  }

  let kachkoStopper = await ItemCategory.findOne({
    where: { slug: 'aluminium-kachko-stopper' },
  });
  if (!kachkoStopper) {
    kachkoStopper = await ItemCategory.create({
      name: 'Aluminium Zaylo Stopper',
      gujaratiName: 'એલ્યુમીનીયમ ઝાયલો સ્ટોપર',
      slug: 'aluminium-kachko-stopper',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'in',
      leftColLabel: 'Size (Quality) & Pis Bhav',
      rightColLabel: 'Select Size',
    });

    const kachkoSizes = ['4 inch', '6 inch', '8 inch', '12 inch', '18 inch', '24 inch'];
    const kachkoVariants = [];
    for (const sz of kachkoSizes) {
      kachkoVariants.push({ categoryId: kachkoStopper.id, name: `${sz} (CP)`, rate: 0, rateUnit: 'pis' });
      kachkoVariants.push({ categoryId: kachkoStopper.id, name: `${sz} (Black)`, rate: 0, rateUnit: 'pis' });
    }
    await CategoryVariant.bulkCreate(kachkoVariants);
  }

  let superMarvalStopper = await ItemCategory.findOne({
    where: { slug: 'super-marval-aluminium-stopper' },
  });
  if (!superMarvalStopper) {
    superMarvalStopper = await ItemCategory.create({
      name: 'Super Marble Aluminium Stopper',
      gujaratiName: 'સુપર માર્બલ એલ્યુમીનીયમ સ્ટોપર',
      slug: 'super-marval-aluminium-stopper',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'in',
      leftColLabel: 'Size (Quality) & Pis Bhav',
      rightColLabel: 'Select Size',
    });

    const marvalSizes = ['4 inch', '6 inch', '8 inch', '10 inch', '12 inch', '18 inch'];
    const marvalVariants = [];
    for (const sz of marvalSizes) {
      marvalVariants.push({ categoryId: superMarvalStopper.id, name: `${sz} (CP)`, rate: 0, rateUnit: 'pis' });
      marvalVariants.push({ categoryId: superMarvalStopper.id, name: `${sz} (Black)`, rate: 0, rateUnit: 'pis' });
    }
    await CategoryVariant.bulkCreate(marvalVariants);
  }

  let handle = await ItemCategory.findOne({ where: { slug: 'handle' } });
  if (!handle) {
    handle = await ItemCategory.create({
      name: 'Handle',
      gujaratiName: 'હેન્ડલ',
      slug: 'handle',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'in',
      leftColLabel: 'Size & Pis Bhav',
      rightColLabel: 'Select Size',
    });
  }

  let tublerLock = await ItemCategory.findOne({ where: { slug: 'tubler-lock' } });
  if (!tublerLock) {
    tublerLock = await ItemCategory.create({
      name: 'Tubler Lock',
      gujaratiName: 'ટ્યુબલર લોક',
      slug: 'tubler-lock',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'in',
      leftColLabel: 'Name / Company & Pis Bhav',
      rightColLabel: 'Select Size',
    });
  }

  let kabatLock = await ItemCategory.findOne({ where: { slug: 'kabat-lock' } });
  if (!kabatLock) {
    kabatLock = await ItemCategory.create({
      name: 'Kabat Lock',
      gujaratiName: 'કબાટ લોક',
      slug: 'kabat-lock',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'in',
      leftColLabel: 'Size (Company) & Pis Bhav',
      rightColLabel: 'Select Size',
    });

    const kabatSizes = ['19 mm', '25 mm', '36 mm'];
    const kabatCompanies = ['Qba', 'Yark', 'Chamis', 'Core'];
    const kabatVariants = [];
    for (const sz of kabatSizes) {
      for (const comp of kabatCompanies) {
        kabatVariants.push({
          categoryId: kabatLock.id,
          name: `${sz} (${comp})`,
          rate: 0,
          rateUnit: 'pis',
        });
      }
    }
    await CategoryVariant.bulkCreate(kabatVariants);
  }

  let drawerLock = await ItemCategory.findOne({ where: { slug: 'drawer-lock' } });
  if (!drawerLock) {
    drawerLock = await ItemCategory.create({
      name: 'Drawer Lock',
      slug: 'drawer-lock',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'in',
      leftColLabel: 'Size (Company) & Pis Bhav',
      rightColLabel: 'Select Size',
    });

    await CategoryVariant.bulkCreate([
      { categoryId: drawerLock.id, name: '19 mm', rate: 0, rateUnit: 'pis' },
      { categoryId: drawerLock.id, name: '25 mm', rate: 0, rateUnit: 'pis' },
    ]);
  }

  let handleLock = await ItemCategory.findOne({ where: { slug: 'handle-lock' } });
  if (!handleLock) {
    handleLock = await ItemCategory.create({
      name: 'Handle Lock',
      slug: 'handle-lock',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'in',
      leftColLabel: 'Model / Company & Pis Bhav',
      rightColLabel: 'Select Size',
    });
  }

  let pushLock = await ItemCategory.findOne({ where: { slug: 'push-lock' } });
  if (!pushLock) {
    pushLock = await ItemCategory.create({
      name: 'Push Lock',
      slug: 'push-lock',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'in',
      leftColLabel: 'Name & Pis Bhav',
      rightColLabel: 'Select Size',
    });
  }

  const kitAndTadiCategories = [
    {
      name: 'Door Kit',
      slug: 'door-kit',
      sizes: ['10 inch kit', '8 inch kit'],
    },
    {
      name: 'Bari Kit',
      gujaratiName: 'બારી કીટ',
      slug: 'bari-kit',
      sizes: ['SS Kit', 'MS Kit'],
    },
    {
      name: 'Halraf',
      gujaratiName: 'હાલરફ',
      slug: 'dabrai',
      sizes: ['6 inch', '8 inch', '10 inch', '12 inch'],
    },
    {
      name: 'Tadi',
      gujaratiName: 'તાડી',
      slug: 'tadi',
      sizes: ['6 inch', '8 inch', '10 inch', '12 inch'],
    },
    {
      name: 'Parlament Mijagra',
      gujaratiName: 'પારલામેન્ટ મીજાગરા',
      slug: 'parlament-mijagra',
      sizes: ['2 inch', '3 inch', '4 inch', '6 inch', '8 inch'],
    },
  ];

  for (const catDef of kitAndTadiCategories) {
    let existingCat = await ItemCategory.findOne({ where: { slug: catDef.slug } });
    if (!existingCat) {
      existingCat = await ItemCategory.create({
        name: catDef.name,
        gujaratiName: catDef.gujaratiName || null,
        slug: catDef.slug,
        layoutType: 'PLY_TABLE',
        sizeUnit: 'in',
        leftColLabel: 'Size & Pis Bhav',
        rightColLabel: 'Select Size',
      });

      await CategoryVariant.bulkCreate(
        catDef.sizes.map((name) => ({
          categoryId: existingCat.id,
          name,
          rate: 0,
          rateUnit: 'pis',
        }))
      );
    }
  }

  const slidingAndSocketCategories = [
    {
      name: 'Sliding Channel',
      gujaratiName: 'સ્લાઇડીંગ ચેનલ',
      slug: 'sliding-channel',
      leftColLabel: 'Size (Feet) & Pis Bhav',
      sizes: ['6 ft', '8 ft', '10 ft', '12 ft'],
    },
    {
      name: 'Sliding Runner Set',
      gujaratiName: 'સ્લાઇડીંગ રનર સેટ',
      slug: 'sliding-runner-set',
      leftColLabel: 'Name & Pis Bhav',
      sizes: [],
    },
    {
      name: 'Concealed Socket',
      gujaratiName: 'કન્સીલ સોકેટ',
      slug: 'concealed-socket',
      leftColLabel: 'Name & Pis Bhav',
      sizes: [],
    },
    {
      name: 'Mojadi Socket',
      gujaratiName: 'મોજડી સોકેટ',
      slug: 'mojadi-socket',
      leftColLabel: 'Name & Pis Bhav',
      sizes: [],
    },
    {
      name: 'Bend Socket',
      gujaratiName: 'બેન્ડ સોકેટ',
      slug: 'bend-socket',
      leftColLabel: 'Name & Pis Bhav',
      sizes: [],
    },
  ];

  for (const catDef of slidingAndSocketCategories) {
    let existingCat = await ItemCategory.findOne({ where: { slug: catDef.slug } });
    if (!existingCat) {
      existingCat = await ItemCategory.create({
        name: catDef.name,
        gujaratiName: catDef.gujaratiName,
        slug: catDef.slug,
        layoutType: 'PLY_TABLE',
        sizeUnit: 'ft',
        leftColLabel: catDef.leftColLabel,
        rightColLabel: 'Select Size',
      });

      if (catDef.sizes.length > 0) {
        await CategoryVariant.bulkCreate(
          catDef.sizes.map((name) => ({
            categoryId: existingCat.id,
            name,
            rate: 0,
            rateUnit: 'pis',
          }))
        );
      }
    }
  }

  const supportAndGripCategories = [
    {
      name: 'Center Support',
      gujaratiName: 'સેન્ટર સપોર્ટ',
      slug: 'center-support',
      sizes: ['C.P.', 'Aluminium (એલ્યુમીનીયમ)'],
    },
    {
      name: 'L-Chapla',
      gujaratiName: 'L-ચપલા',
      slug: 'l-chapla',
      sizes: ['1 inch', '1.5 inch', '2 inch', '3 inch'],
    },
    {
      name: 'Self Dutti',
      slug: 'self-dutti',
      sizes: [],
    },
    {
      name: 'Buffer Dutti',
      slug: 'buffer-dutti',
      sizes: ['4 No.', '8 No.', '6 No.', '10 No.'],
    },
    {
      name: 'Grip',
      slug: 'grip',
      sizes: ['10×35', '12×35', '12×50'],
    },
  ];

  for (const catDef of supportAndGripCategories) {
    let existingCat = await ItemCategory.findOne({ where: { slug: catDef.slug } });
    if (!existingCat) {
      existingCat = await ItemCategory.create({
        name: catDef.name,
        gujaratiName: catDef.gujaratiName || null,
        slug: catDef.slug,
        layoutType: 'PLY_TABLE',
        sizeUnit: 'in',
        leftColLabel: 'Name / Size & Pis Bhav',
        rightColLabel: 'Select Size',
      });

      if (catDef.sizes.length > 0) {
        await CategoryVariant.bulkCreate(
          catDef.sizes.map((name) => ({
            categoryId: existingCat.id,
            name,
            rate: 0,
            rateUnit: 'pis',
          }))
        );
      }
    }
  }

  const stopperAndPaperCategories = [
    {
      name: 'Door Stopper',
      slug: 'door-stopper',
      sizes: [
        'Single',
        'S.S.',
        'Double Door Stopper (S.S.)',
        'Rajwadi',
        'Door Stopper Black (એલ્યુમીનીયમ)',
        'Vandri Lock',
      ],
    },
    {
      name: 'Grinder Paper',
      slug: 'grinder-paper',
      sizes: ['36 No.', '60 No.', '80 No.', '100 No.', '120 No.'],
    },
  ];

  for (const catDef of stopperAndPaperCategories) {
    let existingCat = await ItemCategory.findOne({ where: { slug: catDef.slug } });
    if (!existingCat) {
      existingCat = await ItemCategory.create({
        name: catDef.name,
        slug: catDef.slug,
        layoutType: 'PLY_TABLE',
        sizeUnit: 'in',
        leftColLabel: 'Name / No. & Pis Bhav',
        rightColLabel: 'Select Size',
      });

      await CategoryVariant.bulkCreate(
        catDef.sizes.map((name) => ({
          categoryId: existingCat.id,
          name,
          rate: 0,
          rateUnit: 'pis',
        }))
      );
    }
  }

  let khatakaLock = await ItemCategory.findOne({ where: { slug: 'khataka-lock' } });
  if (!khatakaLock) {
    khatakaLock = await ItemCategory.create({
      name: 'Khataka Lock',
      gujaratiName: 'ખટાકા લોક',
      slug: 'khataka-lock',
      layoutType: 'PLY_TABLE',
      sizeUnit: 'in',
      leftColLabel: 'Khataka (Company) & Pis Bhav',
      rightColLabel: 'Select Size',
    });

    const khatakaTypes = ['4 Khataka', '5 Khataka', '6 Khataka'];
    const khatakaCompanies = ['Yark', 'Orco'];
    const khatakaVariants = [];
    for (const comp of khatakaCompanies) {
      for (const kt of khatakaTypes) {
        khatakaVariants.push({
          categoryId: khatakaLock.id,
          name: `${kt} (${comp})`,
          rate: 0,
          rateUnit: 'pis',
        });
      }
    }
    await CategoryVariant.bulkCreate(khatakaVariants);
  }

  defaultsEnsured = true;
  return ply;
}

export const listCategories = asyncHandler(async (_req, res) => {
  await ensureDefaultCategories();

  const categories = await ItemCategory.findAll({
    order: [['id', 'ASC']],
  });

  res.status(200).json(new ApiResponse(200, categories, 'Categories fetched'));
});

export const getStockOverview = asyncHandler(async (_req, res) => {
  await ensureDefaultCategories();

  const categories = await ItemCategory.findAll({
    include: [
      { model: CategoryVariant, as: 'variants' },
      { model: CategorySize, as: 'sizes' },
      { model: CategoryStock, as: 'stocks' },
    ],
    order: [
      ['id', 'ASC'],
      [{ model: CategoryVariant, as: 'variants' }, 'id', 'ASC'],
    ],
  });

  const sorted = categories.map((cat) => {
    const plain = cat.get({ plain: true });
    plain.sizes = (plain.sizes || []).sort((a, b) => {
      if (plain.sizeUnit === 'in') {
        const lenDiff = Number(a.lengthFt) - Number(b.lengthFt);
        return lenDiff !== 0 ? lenDiff : Number(a.widthFt) - Number(b.widthFt);
      }
      return Number(b.sqFt) - Number(a.sqFt) || a.id - b.id;
    });
    return plain;
  });

  res.status(200).json(new ApiResponse(200, sorted, 'Stock overview fetched'));
});

export const createCategory = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  const gujaratiName = String(req.body.gujaratiName || '').trim() || null;
  const layoutType = String(req.body.layoutType || 'CUSTOM').trim() || 'CUSTOM';
  const sizeUnit = req.body.sizeUnit === 'in' ? 'in' : 'ft';
  const leftColLabel = String(req.body.leftColLabel || '').trim() || 'Thickness & S.F. Bhav';
  const rightColLabel =
    String(req.body.rightColLabel || '').trim() ||
    (sizeUnit === 'in' ? 'Size (Inch)' : 'Size (Feet)');

  if (!name) {
    throw new ApiError(400, 'Category name is required');
  }

  const slug = toSlug(name);
  if (!slug) {
    throw new ApiError(400, 'Please enter a valid category name');
  }

  const existing = await ItemCategory.findOne({ where: { slug } });
  if (existing) {
    throw new ApiError(409, `Category "${name}" already exists`);
  }

  const created = await ItemCategory.create({
    name,
    gujaratiName,
    slug,
    layoutType,
    sizeUnit,
    leftColLabel,
    rightColLabel,
  });

  res.status(201).json(new ApiResponse(201, created, 'Category created'));
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const category = await ItemCategory.findByPk(req.params.categoryId);
  if (!category) {
    throw new ApiError(404, 'Category not found');
  }
  if (category.slug === 'ply') {
    throw new ApiError(400, 'Default Ply category cannot be deleted');
  }

  await category.destroy();
  res.status(200).json(new ApiResponse(200, null, 'Category deleted'));
});

export const getCategoryItems = asyncHandler(async (req, res) => {
  const category = await ItemCategory.findByPk(req.params.categoryId);
  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  const sizeOrder =
    category.sizeUnit === 'in'
      ? [
          ['lengthFt', 'ASC'],
          ['widthFt', 'ASC'],
        ]
      : [
          ['sqFt', 'DESC'],
          ['id', 'ASC'],
        ];

  const [variants, sizes] = await Promise.all([
    CategoryVariant.findAll({
      where: { categoryId: category.id },
      order: [['id', 'ASC']],
    }),
    CategorySize.findAll({
      where: { categoryId: category.id },
      order: sizeOrder,
    }),
  ]);

  res.status(200).json(new ApiResponse(200, { category, variants, sizes }, 'Category items fetched'));
});

export const createVariant = asyncHandler(async (req, res) => {
  const category = await ItemCategory.findByPk(req.params.categoryId);
  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  const name = String(req.body.name || '').trim();
  const rate = Number(req.body.rate);
  const rateUnit = String(req.body.rateUnit || 'sf').trim() || 'sf';
  const feetPerPiece =
    req.body.feetPerPiece !== undefined && req.body.feetPerPiece !== ''
      ? Number(req.body.feetPerPiece)
      : null;

  if (!name) {
    throw new ApiError(400, 'Name / Thickness is required');
  }
  if (Number.isNaN(rate) || rate < 0) {
    throw new ApiError(400, 'Bhav / Rate must be 0 or greater');
  }
  if (feetPerPiece !== null && (Number.isNaN(feetPerPiece) || feetPerPiece < 0)) {
    throw new ApiError(400, 'Feet per patti must be 0 or greater');
  }

  const created = await CategoryVariant.create({
    categoryId: category.id,
    name,
    rate,
    rateUnit,
    feetPerPiece,
  });

  res.status(201).json(new ApiResponse(201, created, 'Item added'));
});

export const updateVariant = asyncHandler(async (req, res) => {
  const variant = await CategoryVariant.findOne({
    where: { id: req.params.variantId, categoryId: req.params.categoryId },
  });
  if (!variant) {
    throw new ApiError(404, 'Item not found');
  }

  if (req.body.name !== undefined) {
    const name = String(req.body.name || '').trim();
    if (!name) throw new ApiError(400, 'Name cannot be empty');
    variant.name = name;
  }

  if (req.body.rate !== undefined) {
    const rate = Number(req.body.rate);
    if (Number.isNaN(rate) || rate < 0) {
      throw new ApiError(400, 'Bhav / Rate must be 0 or greater');
    }
    variant.rate = rate;
  }

  if (req.body.rateUnit !== undefined) {
    variant.rateUnit = String(req.body.rateUnit || 'sf').trim() || 'sf';
  }

  if (req.body.feetPerPiece !== undefined) {
    const feet =
      req.body.feetPerPiece === null || req.body.feetPerPiece === ''
        ? null
        : Number(req.body.feetPerPiece);
    if (feet !== null && (Number.isNaN(feet) || feet < 0)) {
      throw new ApiError(400, 'Feet per patti must be 0 or greater');
    }
    variant.feetPerPiece = feet;
  }

  await variant.save();
  res.status(200).json(new ApiResponse(200, variant, 'Item updated'));
});

export const deleteVariant = asyncHandler(async (req, res) => {
  const variant = await CategoryVariant.findOne({
    where: { id: req.params.variantId, categoryId: req.params.categoryId },
  });
  if (!variant) {
    throw new ApiError(404, 'Item not found');
  }

  await variant.destroy();
  res.status(200).json(new ApiResponse(200, null, 'Item deleted'));
});

export const createSize = asyncHandler(async (req, res) => {
  const category = await ItemCategory.findByPk(req.params.categoryId);
  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  const lengthFt = Number(req.body.lengthFt);
  const widthFt = Number(req.body.widthFt);

  if (Number.isNaN(lengthFt) || lengthFt <= 0 || Number.isNaN(widthFt) || widthFt <= 0) {
    throw new ApiError(400, 'Length and width must be greater than 0');
  }

  const isInch = category.sizeUnit === 'in';
  const sqFt = isInch
    ? Number(((lengthFt * widthFt) / 144).toFixed(2))
    : Number((lengthFt * widthFt).toFixed(2));
  const label =
    String(req.body.label || '').trim() ||
    `${lengthFt} × ${widthFt} ${isInch ? 'in' : 'ft'}`;

  const created = await CategorySize.create({
    categoryId: category.id,
    label,
    lengthFt,
    widthFt,
    sqFt,
  });

  res.status(201).json(new ApiResponse(201, created, 'Size added'));
});

export const deleteSize = asyncHandler(async (req, res) => {
  const size = await CategorySize.findOne({
    where: { id: req.params.sizeId, categoryId: req.params.categoryId },
  });
  if (!size) {
    throw new ApiError(404, 'Size not found');
  }

  await size.destroy();
  res.status(200).json(new ApiResponse(200, null, 'Size deleted'));
});

export const upsertStockQuantity = asyncHandler(async (req, res) => {
  const categoryId = Number(req.body.categoryId);
  const variantId = Number(req.body.variantId);
  const sizeId = req.body.sizeId ? Number(req.body.sizeId) : null;
  const quantity = Number(req.body.quantity);

  if (!categoryId || !variantId) {
    throw new ApiError(400, 'Category and item variant are required');
  }
  if (Number.isNaN(quantity)) {
    throw new ApiError(400, 'Valid quantity is required');
  }

  const existing = await CategoryStock.findOne({
    where: { categoryId, variantId, sizeId },
    paranoid: false,
  });

  if (existing) {
    if (existing.deletedAt) {
      await existing.restore();
    }
    const nextQty = Number(quantity.toFixed(2));
    if (nextQty <= 0 && sizeId) {
      const customSize = await CategorySize.findByPk(sizeId);
      if (customSize?.isCustomOrderSize) {
        await existing.destroy();
        await customSize.destroy();
        res.status(200).json(new ApiResponse(200, null, 'Custom stock cleared'));
        return;
      }
    }
    await existing.update({ quantity: nextQty });
    res.status(200).json(new ApiResponse(200, existing, 'Stock updated'));
    return;
  }

  const created = await CategoryStock.create({
    categoryId,
    variantId,
    sizeId,
    quantity: Number(quantity.toFixed(2)),
  });

  res.status(201).json(new ApiResponse(201, created, 'Stock saved'));
});

