// Mobile Menu Toggle
const menuBtn = document.getElementById('menu-btn');
const mobileMenu = document.getElementById('mobile-menu');

menuBtn.addEventListener('click', () => {
    mobileMenu.classList.toggle('hidden');
});

// Close mobile menu when a link is clicked
document.querySelectorAll('#mobile-menu a').forEach(link => {
    link.addEventListener('click', () => {
        mobileMenu.classList.add('hidden');
    });
});

// Smooth scroll for anchor links
document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', (e) => {
        const href = link.getAttribute('href');
        if (href !== '#') {
            e.preventDefault();
            const target = document.querySelector(href);
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        }
    });
});

// Intersection Observer for fade-in animations
const observerOptions = {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
};

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
        }
    });
}, observerOptions);

// Add fade-up class to elements and observe them
document.querySelectorAll('.project-card').forEach((element, index) => {
    element.classList.add('fade-up');
    element.style.animationDelay = `${index * 0.05}s`;
    observer.observe(element);
});

// Add animation to section headings
document.querySelectorAll('aside h3, main h3').forEach(element => {
    element.classList.add('fade-up');
    observer.observe(element);
});

// Navigation highlight on scroll
const sections = document.querySelectorAll('section[id]');
const navLinks = document.querySelectorAll('nav a[href^="#"]');

window.addEventListener('scroll', () => {
    let current = '';

    sections.forEach(section => {
        const sectionTop = section.offsetTop;
        const sectionHeight = section.clientHeight;
        if (scrollY >= sectionTop - 200) {
            current = section.getAttribute('id');
        }
    });

    navLinks.forEach(link => {
        link.classList.remove('text-indigo-600', 'font-semibold');
        if (link.getAttribute('href').slice(1) === current) {
            link.classList.add('text-indigo-600', 'font-semibold');
        }
    });
});

// Add initial hero content animations
window.addEventListener('load', () => {
    const heroElements = document.querySelectorAll('.hero-section .avatar, .hero-section h1, .hero-section p, .hero-section .flex');
    heroElements.forEach((element, index) => {
        element.style.animation = `fadeInDown 0.6s ease forwards`;
        element.style.animationDelay = `${index * 0.1}s`;
    });

    // Animate aside content
    const asideElements = document.querySelectorAll('aside > div');
    asideElements.forEach((element, index) => {
        element.style.animation = `fadeInLeft 0.6s ease forwards`;
        element.style.animationDelay = `${0.3 + index * 0.1}s`;
        element.style.opacity = '0';
    });
});

// Add CSS animations
const style = document.createElement('style');
style.textContent = `
    @keyframes fadeInDown {
        from {
            opacity: 0;
            transform: translateY(-20px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }

    @keyframes fadeInLeft {
        from {
            opacity: 0;
            transform: translateX(-20px);
        }
        to {
            opacity: 1;
            transform: translateX(0);
        }
    }

    @keyframes fadeInUp {
        from {
            opacity: 0;
            transform: translateY(20px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }

    .fade-up.visible {
        animation: fadeInUp 0.6s ease forwards;
    }
`;
document.head.appendChild(style);

// Project card click animation
document.querySelectorAll('.project-card').forEach(card => {
    card.addEventListener('mouseenter', function() {
        this.style.transform = 'translateY(-8px)';
    });
    card.addEventListener('mouseleave', function() {
        this.style.transform = 'translateY(0)';
    });
});
