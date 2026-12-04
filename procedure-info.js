(() => {
  const procedureDetails = {
    checkup: {
      title: 'Dental check-up',
      description: 'A routine examination of your teeth and gums to help identify concerns and understand your oral health needs.',
      estimate: '₱300–₱700',
      expect: 'The dentist checks your teeth and gums, listens to your concerns, and discusses any recommended next steps.',
      image: 'https://images.unsplash.com/photo-1685022036266-7db6e5161ee1?auto=format&fit=crop&w=1200&q=85',
      imageAlt: 'Dentist examining a patient during a dental check-up',
      photoSource: 'https://unsplash.com/photos/a-dentist-examines-a-patients-teeth-in-a-dental-office-bV11jf8dGso'
    },
    extraction: {
      title: 'Tooth extraction',
      description: 'A consultation and tooth removal service when extraction is recommended after a dental assessment.',
      estimate: '₱500–₱3,000',
      expect: 'The dentist examines the tooth, explains the available options, and discusses what to expect before treatment.',
      image: 'https://images.unsplash.com/photo-1758206524132-72a2aa6639e2?auto=format&fit=crop&w=1200&q=85',
      imageAlt: 'Dental team performing a tooth extraction procedure',
      photoSource: 'https://unsplash.com/photos/dentist-performs-procedure-on-a-patient-with-assistance-odj9iQXCuVc'
    },
    cleaning: {
      title: 'Dental cleaning',
      description: 'A professional cleaning visit focused on removing plaque and buildup and supporting healthy gums.',
      estimate: '₱800–₱1,500',
      expect: 'The clinic assesses your cleaning needs, cleans your teeth, and can share practical oral-care guidance.',
      image: 'https://images.unsplash.com/photo-1766338390573-ec092d69cdcb?auto=format&fit=crop&w=1200&q=85',
      imageAlt: 'Dentist cleaning a patient’s teeth with dental tools',
      photoSource: 'https://unsplash.com/photos/dentist-cleaning-patients-teeth-with-tools-DDi6R1DGnoQ'
    },
    orthodontic: {
      title: 'Orthodontic consultation',
      description: 'An initial discussion about tooth alignment, bite concerns, and possible orthodontic treatment options.',
      estimate: '₱300–₱700',
      expect: 'The dentist reviews your concerns and explains which treatment options may be suitable for further assessment.',
      image: 'https://images.unsplash.com/photo-1662837625427-970713d74aa6?auto=format&fit=crop&w=1200&q=85',
      imageAlt: 'Dentist examining a patient’s teeth and bite',
      photoSource: 'https://unsplash.com/photos/a-dentist-examining-a-patient-GxctDhxhbxM'
    },
    braces: {
      title: 'Braces',
      description: 'Orthodontic treatment options to help address tooth alignment. The clinic offers six braces types.',
      estimate: 'See estimates in the booking form',
      expect: 'The dentist assesses your teeth and discusses suitable braces types, treatment planning, and the confirmed price.',
      image: 'images/braces/traditional-metal.jpg',
      imageAlt: 'Close-up photograph showing dental braces on teeth',
      photoSource: 'https://unsplash.com/photos/a-close-up-of-a-tooth-with-braces-on-it-P8ernb_Ht-M'
    },
    whitening: {
      title: 'Teeth whitening',
      description: 'A cosmetic consultation to discuss tooth shade goals and whether whitening may be suitable for you.',
      estimate: '₱6,000–₱15,000',
      expect: 'The dentist discusses your goals and reviews suitable options before confirming the treatment plan and price.',
      image: 'https://images.unsplash.com/photo-1684607632599-748b1792a116?auto=format&fit=crop&w=1200&q=85',
      imageAlt: 'Patient showing a bright smile after cosmetic dental care',
      photoSource: 'https://unsplash.com/photos/a-woman-in-a-gray-shirt-is-smiling-fBiJxs5GhaM'
    }
  };

  const bracesTypes = {
    metal: {
      name: 'Traditional Metal Braces', description: 'Durable stainless-steel brackets with customizable elastic bands.', min: 25000, max: 60000,
      image: 'images/braces/traditional-metal.jpg', imageAlt: 'Close-up of traditional stainless-steel braces with metal brackets and archwire', photoSource: 'https://www.staggersorthodontics.com/index.php/treatments/traditional-braces'
    },
    ceramic: {
      name: 'Ceramic (Clear) Braces', description: 'Tooth-colored or clear brackets for a less noticeable look.', min: 45000, max: 80000,
      image: 'images/braces/ceramic-clear.jpg', imageAlt: 'Close-up of teeth fitted with clear ceramic braces', photoSource: 'https://www.kingstonortho.co.uk/ceramic-braces'
    },
    'self-ligating': {
      name: 'Self-Ligating Braces', description: 'Brackets use a built-in clip to hold the wire instead of elastic ties.', min: 60000, max: 180000,
      image: 'images/braces/self-ligating.jpg', imageAlt: 'Clinical close-up showing teeth treated with self-ligating braces', photoSource: 'https://drlapteva.ru/blog/brekety-samoligiruyushhie-ili-ligaturnye-chto-vybrat/'
    },
    lingual: {
      name: 'Lingual Braces', description: 'Brackets are placed on the tongue side of the teeth.', min: 80000, max: 200000,
      image: 'images/braces/lingual.jpg', imageAlt: 'Close-up of lingual braces attached to the inner side of the teeth', photoSource: 'https://www.kingstonortho.co.uk/lingual-braces-kingston'
    },
    aligners: {
      name: 'Clear Aligners', description: 'Removable transparent trays changed throughout treatment.', min: 120000, max: 275000,
      image: 'images/braces/clear-aligners.jpg', imageAlt: 'Close-up showing transparent clear aligner trays over the teeth', photoSource: 'https://www.mygcdental.com/invisalign'
    },
    sapphire: {
      name: 'Sapphire Braces', description: 'Clear sapphire brackets for a discreet fixed-brace option.', min: 75000, max: 120000,
      image: 'images/braces/sapphire.jpg', imageAlt: 'Close-up of clear sapphire brackets fitted to a patient’s teeth', photoSource: 'https://www.ortodoncie-teplice.cz/cs/typy-rovnatek/'
    }
  };

  const dialog = document.getElementById('procedureInfoDialog');
  if (!dialog) return;
  const title = document.getElementById('procedureInfoTitle');
  const description = document.getElementById('procedureInfoDescription');
  const estimate = document.getElementById('procedureInfoEstimate');
  const expect = document.getElementById('procedureInfoExpect');
  const art = document.getElementById('procedureInfoArt');
  const estimateNote = dialog.querySelector('.procedure-info-estimate small');
  const braceTypeSelector = document.getElementById('braceTypeSelector');
  const braceTypeButtons = [...dialog.querySelectorAll('[data-brace-option]')];
  const closeButton = dialog.querySelector('[data-procedure-close]');
  let returnFocus = null;

  const pesoRange = (minimum, maximum) => `₱${minimum.toLocaleString('en-PH')}–₱${maximum.toLocaleString('en-PH')}`;

  function showBraceType(typeKey) {
    const type = bracesTypes[typeKey];
    if (!type) return;
    const downPaymentMinimum = Math.round(type.min * .4);
    const downPaymentMaximum = Math.round(type.max * .5);
    braceTypeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.braceOption === typeKey)));
    description.textContent = type.description;
    estimate.textContent = pesoRange(type.min, type.max);
    estimateNote.textContent = `Estimated downpayment: ${pesoRange(downPaymentMinimum, downPaymentMaximum)}. Final price is confirmed by the dentist.`;
    expect.textContent = 'The dentist will assess your teeth and discuss whether this option is suitable before confirming the treatment plan and price.';
    renderPhoto(type.image, type.imageAlt, type.photoSource);
  }

  function renderPhoto(imageUrl, imageAlt, photoSource) {
    art.innerHTML = `<img src="${imageUrl}" alt="${imageAlt}" loading="eager" decoding="async"><a class="procedure-photo-credit" href="${photoSource}" target="_blank" rel="noopener noreferrer">View photo source ↗</a>`;
  }

  function openDetails(button) {
    const details = procedureDetails[button.dataset.procedure];
    if (!details) return;
    returnFocus = button;
    title.textContent = details.title;
    description.textContent = details.description;
    estimate.textContent = details.estimate;
    expect.textContent = details.expect;
    braceTypeSelector.hidden = button.dataset.procedure !== 'braces';
    braceTypeButtons.forEach(optionButton => optionButton.setAttribute('aria-pressed', 'false'));
    estimateNote.textContent = 'Final pricing is confirmed by the dentist after assessment.';
    if (button.dataset.procedure === 'braces') {
      estimate.textContent = 'Choose a type below';
      estimateNote.textContent = 'Select one of the six braces types to view its estimated price and downpayment.';
      expect.textContent = 'Each treatment type has a different estimate. Choose one of the six options below to see the details.';
    }
    renderPhoto(details.image, details.imageAlt, details.photoSource);
    dialog.showModal();
    closeButton.focus();
  }

  document.querySelectorAll('[data-procedure]').forEach(button => {
    button.addEventListener('click', () => openDetails(button));
  });
  braceTypeButtons.forEach(button => {
    button.addEventListener('click', () => showBraceType(button.dataset.braceOption));
  });
  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (returnFocus?.isConnected) returnFocus.focus();
  });
})();
