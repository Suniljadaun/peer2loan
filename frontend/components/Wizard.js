// Wizard.js - Step-Based Wizard Component
// Multi-step form wizard with validation and progress tracking

const Wizard = {
    currentStep: 1,
    totalSteps: 3,
    data: {},
    onComplete: null,

    // Initialize wizard
    init: (steps, onComplete) => {
        Wizard.totalSteps = steps;
        Wizard.currentStep = 1;
        Wizard.data = {};
        Wizard.onComplete = onComplete;
        Wizard.loadDraft();
    },

    // Render wizard UI
    render: (stepContents, stepLabels) => {
        const stepsHTML = stepLabels.map((label, index) => {
            const stepNum = index + 1;
            let stepClass = '';
            if (stepNum < Wizard.currentStep) stepClass = 'completed';
            if (stepNum === Wizard.currentStep) stepClass = 'active';

            return `
                <div class="wizard-step ${stepClass}">
                    <div class="wizard-step-number">${stepNum}</div>
                    <div class="wizard-step-label">${label}</div>
                </div>
            `;
        }).join('');

        const progressPercent = ((Wizard.currentStep - 1) / (Wizard.totalSteps - 1)) * 100;

        const contentHTML = stepContents.map((content, index) => {
            const isActive = index + 1 === Wizard.currentStep;
            return `
                <div class="wizard-step-content ${isActive ? 'active' : ''}" id="wizard-step-${index + 1}">
                    ${content}
                </div>
            `;
        }).join('');

        return `
            <div class="wizard-container">
                <div class="wizard-steps">
                    <div class="wizard-progress-line" style="width: ${progressPercent}%"></div>
                    ${stepsHTML}
                </div>
                <div class="wizard-content">
                    ${contentHTML}
                </div>
                <div class="wizard-navigation">
                    <button class="btn btn-secondary" onclick="Wizard.prevStep()" 
                        ${Wizard.currentStep === 1 ? 'disabled' : ''}>
                        Previous
                    </button>
                    ${Wizard.currentStep < Wizard.totalSteps ?
                `<button class="btn btn-primary" onclick="Wizard.nextStep()">Next</button>` :
                `<button class="btn btn-success" onclick="Wizard.complete()">Complete</button>`
            }
                </div>
            </div>
        `;
    },

    // Navigate to next step
    nextStep: () => {
        if (!Wizard.validateCurrentStep()) {
            return; // Validation failed
        }

        if (Wizard.currentStep < Wizard.totalSteps) {
            Wizard.currentStep++;
            Wizard.updateView();
            Wizard.saveDraft();
        }
    },

    // Navigate to previous step
    prevStep: () => {
        if (Wizard.currentStep > 1) {
            Wizard.currentStep--;
            Wizard.updateView();
        }
    },

    // Update wizard view
    updateView: () => {
        // Update step indicators
        document.querySelectorAll('.wizard-step').forEach((step, index) => {
            const stepNum = index + 1;
            step.classList.remove('active', 'completed');

            if (stepNum < Wizard.currentStep) {
                step.classList.add('completed');
            } else if (stepNum === Wizard.currentStep) {
                step.classList.add('active');
            }
        });

        // Update progress line
        const progressPercent = ((Wizard.currentStep - 1) / (Wizard.totalSteps - 1)) * 100;
        const progressLine = document.querySelector('.wizard-progress-line');
        if (progressLine) {
            progressLine.style.width = `${progressPercent}%`;
        }

        // Update content
        document.querySelectorAll('.wizard-step-content').forEach((content, index) => {
            content.classList.remove('active');
            if (index + 1 === Wizard.currentStep) {
                content.classList.add('active');
            }
        });

        // Update navigation buttons
        const prevBtn = document.querySelector('.wizard-navigation .btn-secondary');
        const nextBtn = document.querySelector('.wizard-navigation .btn-primary, .wizard-navigation .btn-success');

        if (prevBtn) {
            prevBtn.disabled = Wizard.currentStep === 1;
        }

        if (nextBtn) {
            if (Wizard.currentStep < Wizard.totalSteps) {
                nextBtn.textContent = 'Next';
                nextBtn.className = 'btn btn-primary';
                nextBtn.onclick = Wizard.nextStep;
            } else {
                nextBtn.textContent = 'Complete';
                nextBtn.className = 'btn btn-success';
                nextBtn.onclick = Wizard.complete;
            }
        }

        // Scroll to top of wizard
        window.scrollTo({ top: 0, behavior: 'smooth' });
    },

    // Validate current step (override this with custom validation)
    validateCurrentStep: () => {
        const currentContent = document.getElementById(`wizard-step-${Wizard.currentStep}`);
        if (!currentContent) return true;

        // Check for required fields in current step
        const requiredFields = currentContent.querySelectorAll('[required]');
        let isValid = true;

        requiredFields.forEach(field => {
            if (!field.value || field.value.trim() === '') {
                field.classList.add('error');
                isValid = false;

                // Show error message if it doesn't exist
                let errorMsg = field.parentElement.querySelector('.error-message');
                if (!errorMsg) {
                    errorMsg = document.createElement('span');
                    errorMsg.className = 'error-message';
                    errorMsg.textContent = 'This field is required';
                    field.parentElement.appendChild(errorMsg);
                }
            } else {
                field.classList.remove('error');
                const errorMsg = field.parentElement.querySelector('.error-message');
                if (errorMsg) errorMsg.remove();
            }
        });

        if (!isValid) {
            alert('Please fill in all required fields');
        }

        return isValid;
    },

    // Complete wizard
    complete: () => {
        if (!Wizard.validateCurrentStep()) {
            return;
        }

        // Collect all form data
        Wizard.collectData();

        // Call completion callback if provided
        if (typeof Wizard.onComplete === 'function') {
            Wizard.onComplete(Wizard.data);
        }

        // Clear draft
        Wizard.clearDraft();
    },

    // Collect data from all steps
    collectData: () => {
        document.querySelectorAll('.wizard-step-content input, .wizard-step-content select, .wizard-step-content textarea').forEach(field => {
            if (field.name) {
                if (field.type === 'checkbox') {
                    Wizard.data[field.name] = field.checked;
                } else if (field.type === 'radio') {
                    if (field.checked) {
                        Wizard.data[field.name] = field.value;
                    }
                } else {
                    Wizard.data[field.name] = field.value;
                }
            }
        });
    },

    // Save draft to localStorage
    saveDraft: () => {
        Wizard.collectData();
        localStorage.setItem('wizard-draft', JSON.stringify({
            currentStep: Wizard.currentStep,
            data: Wizard.data
        }));
    },

    // Load draft from localStorage
    loadDraft: () => {
        const draft = localStorage.getItem('wizard-draft');
        if (draft) {
            try {
                const parsed = JSON.parse(draft);
                Wizard.currentStep = parsed.currentStep || 1;
                Wizard.data = parsed.data || {};

                // Restore form values
                setTimeout(() => {
                    Object.keys(Wizard.data).forEach(key => {
                        const field = document.querySelector(`[name="${key}"]`);
                        if (field) {
                            if (field.type === 'checkbox') {
                                field.checked = Wizard.data[key];
                            } else if (field.type === 'radio') {
                                if (field.value === Wizard.data[key]) {
                                    field.checked = true;
                                }
                            } else {
                                field.value = Wizard.data[key];
                            }
                        }
                    });
                }, 100);
            } catch (e) {
                console.error('Error loading wizard draft:', e);
            }
        }
    },

    // Clear draft from localStorage
    clearDraft: () => {
        localStorage.removeItem('wizard-draft');
    },

    // Reset wizard
    reset: () => {
        Wizard.currentStep = 1;
        Wizard.data = {};
        Wizard.clearDraft();
        Wizard.updateView();
    }
};
