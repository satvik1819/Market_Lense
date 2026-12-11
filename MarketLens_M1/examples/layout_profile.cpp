// Native counterpart of the sequential/scattered layout experiment.
// Compile: g++ -O3 -std=c++17 examples/layout_profile.cpp -o layout_profile
// Profile (Linux): perf stat -e cycles,instructions,cache-misses,branches,branch-misses ./layout_profile
// The JavaScript dashboard does not claim hardware counter access.
#include <algorithm>
#include <chrono>
#include <cstdint>
#include <iostream>
#include <numeric>
#include <random>
#include <vector>

int main() {
    constexpr std::size_t N = 1000000;
    constexpr int REPEATS = 20;
    std::vector<int> price(N), stock(N), category(N);
    std::vector<std::size_t> order(N);
    std::mt19937 rng(5206);
    std::uniform_int_distribution<int> price_distribution(0, 99999);
    std::uniform_int_distribution<int> bit(0, 1);
    for(std::size_t i=0;i<N;++i){
        price[i]=price_distribution(rng);
        stock[i]=bit(rng);
        category[i]=bit(rng);
        order[i]=i;
    }
    std::shuffle(order.begin(), order.end(), rng);
    auto bench=[&](bool indirect){
        std::uint64_t hits=0;
        auto start=std::chrono::steady_clock::now();
        for(int r=0;r<REPEATS;++r){
            for(std::size_t i=0;i<N;++i){
                const auto j=indirect?order[i]:i;
                if(category[j]&&stock[j]&&price[j]<60000)++hits;
            }
        }
        auto end=std::chrono::steady_clock::now();
        auto ms=std::chrono::duration<double,std::milli>(end-start).count();
        std::cout<<(indirect?"scattered":"contiguous")<<",hits="<<hits<<",ms="<<ms<<'\n';
        return hits;
    };
    const auto baseline=bench(false);
    const auto shuffled=bench(true);
    if(baseline!=shuffled){std::cerr<<"Mismatch\n";return 1;}
    return 0;
}
